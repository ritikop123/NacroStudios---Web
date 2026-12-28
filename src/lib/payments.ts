import 'server-only';
import { randomInt } from 'node:crypto';
import { allCoins, coinOf, coins, MINUTES, type Coin, type PayProblem } from '@/content/coins';
import { scan, usdRate } from './chains';
import { query, transaction, type Query } from './db';
import { EXTRA_SLOT_CENTS, issueLicencesForOrder, MAX_SERVERS } from './licence';
import type { User } from './session';

// Everyone pays to the same address of a coin, so the amount says which order a payment is for: it is a little more
// than the price, and no other open payment in that coin has the same one. checkPayments() looks for the money.

/** Money that comes this long after the time ran out still counts, for coins whose price moves. */
const GRACE = '15 minutes';
/** How long we keep looking after the time ran out. A coin that is always a dollar is accepted all that time. */
const WATCH = '24 hours';
/** How far off the amount may be when the customer gives us the transaction ID. */
const CLOSE = [0.9, 1.1];
/** A transaction ID in SQL, to compare it with another: some are written with 0x and some without. */
const plain = (column: string) => `regexp_replace(lower(${column}), '^0x', '')`;
/** Between two looks at the same coin, however many customers are waiting. */
const PAUSE = '20 seconds';

// Asking for a payment ------------------------------------------------------------

/** A little more than the price, in the coin's smallest unit. The first tries add at most 2 cents, and only if those are taken more. */
export function askFor(cents: number, rate: number, coin: Coin, attempt: number): bigint {
  // In steps that customers can still read and type, such as 0.0001 USDT.
  const step = 10n ** BigInt(coin.decimals - coin.shown);
  const perCent = 10 ** coin.shown / rate / 100;
  const extra = attempt < 10 ? 2 : attempt < 25 ? 10 : 50;
  return BigInt(Math.ceil(cents * perCent) + randomInt(1, Math.max(20, Math.floor(extra * perCent)) + 1)) * step;
}

/** Adds what the customer has to send for an order, or goes back to what they were asked before in the same coin. */
async function addPayment(run: Query, orderId: string, cents: number, coin: Coin, rate: number): Promise<void> {
  const [same] = await run(
    `update crypto_payments set chosen_at = now()
     where order_id = $1 and coin = $2 and address = $3 and open and expires_at > now() + interval '15 minutes' returning id`, [orderId, coin.id, coin.address]);
  if (same) return;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const [added] = await run(
      `insert into crypto_payments (order_id, coin, address, units, usd_rate, expires_at, watch_until)
       values ($1, $2, $3, $4, $5, now() + $6 * interval '1 minute', now() + $6 * interval '1 minute' + $7::interval)
       on conflict (coin, units) where open do nothing returning id`,
      [orderId, coin.id, coin.address, askFor(cents, rate, coin, attempt).toString(), rate, MINUTES, WATCH]);
    if (added) return;
  }
  throw new Error(`No free amount left for ${coin.id}.`);
}

type Started = { order: string } | { problem: PayProblem };

/** The coin and its price, looked up before the database is held. */
async function priced(coinId: string): Promise<{ coin: Coin; rate: number } | { problem: PayProblem }> {
  const coin = coins.find(({ id }) => id === coinId);
  if (!coin) return { problem: 'coin' };
  try {
    return { coin, rate: await usdRate(coin) };
  } catch (error) {
    console.error('No price:', error);
    return { problem: 'rate' };
  }
}

/** Holds the account, so that pressing twice can't start two orders, and says whether it asked for too many payments. */
async function tooMany(run: Query, userId: string): Promise<boolean> {
  await run('select id from users where id = $1 for update', [userId]);
  const [{ asked }] = await run<{ asked: number }>(
    `select count(*)::int as asked from crypto_payments p join orders o on o.id = p.order_id where o.user_id = $1 and p.created_at > now() - interval '1 hour'`, [userId]);
  return asked >= 20;
}

/** Starts an order for one product, or continues the one this customer has not paid yet. */
export async function startOrder(user: User, productId: string, coinId: string): Promise<Started> {
  const [product] = await query<{ id: string; name: string; cents: number; currency: string }>(
    `select id::text, name, price_cents as cents, currency from products where id = $1 and (status = 'published' or $2)`, [productId, user.role === 'admin']);
  // Everything is priced in dollars, and only dollars can be turned into coins here.
  if (!product || product.currency !== 'USD') return { problem: 'gone' };
  // One licence per customer per plugin: an owner adds server slots instead of buying it again.
  const [owned] = await query('select 1 from licences where user_id = $1 and product_id = $2 and status = $3 limit 1', [user.id, product.id, 'active']);
  if (owned) return { problem: 'owned' };
  const found = product.cents > 0 ? await priced(coinId) : null;
  if (found && 'problem' in found) return found;

  return transaction(async (run): Promise<Started> => {
    if (await tooMany(run, user.id)) return { problem: 'tooMany' };
    const [open] = await run<{ id: string }>(
      `select o.id::text from orders o join order_items i on i.order_id = o.id
       where o.user_id = $1 and i.product_id = $2 and o.total_cents = $3 and o.status = $4 order by o.id desc limit 1`,
      [user.id, product.id, product.cents, found ? 'pending' : 'paid']);
    let order = open?.id;
    if (!order) {
      [{ id: order }] = await run<{ id: string }>('insert into orders (user_id, total_cents, currency) values ($1, $2, $3) returning id::text', [user.id, product.cents, product.currency]);
      await run('insert into order_items (order_id, product_id, name, price_cents) values ($1, $2, $3, $4)', [order, product.id, product.name, product.cents]);
      if (!found) await markPaid(run, order, 'free', `order-${order}`);
    }
    if (found) await addPayment(run, order, product.cents, found.coin, found.rate);
    return { order };
  });
}

/** Another coin, or a new amount after the time ran out, for an order that is not paid yet. */
export async function changeCoin(user: User, orderId: string, coinId: string): Promise<Started> {
  const found = await priced(coinId);
  if ('problem' in found) return found;
  return transaction(async (run): Promise<Started> => {
    if (await tooMany(run, user.id)) return { problem: 'tooMany' };
    const [order] = await run<{ id: string; cents: number }>(
      `select id::text, total_cents as cents from orders where id = $1 and user_id = $2 and status = 'pending' for update`, [orderId, user.id]);
    if (!order) return { problem: 'settled' };
    await addPayment(run, order.id, order.cents, found.coin, found.rate);
    return { order: order.id };
  });
}

/** Buys one extra server slot for a licence the customer already holds: paying raises its server limit. */
export async function startSlotOrder(user: User, licenceId: string, coinId: string): Promise<Started> {
  const [licence] = await query<{ id: string; productId: string; product: string }>(
    `select l.id::text, l.product_id::text as "productId", p.name as product
     from licences l join products p on p.id = l.product_id
     where l.id = $1 and l.user_id = $2 and l.status = 'active'`, [licenceId, user.id]);
  if (!licence) return { problem: 'notOwned' };
  const found = await priced(coinId);
  if ('problem' in found) return found;

  return transaction(async (run): Promise<Started> => {
    if (await tooMany(run, user.id)) return { problem: 'tooMany' };
    // Hold the licence row, then count its limit plus slots already bought but not yet paid, so the max can't be passed by opening several at once.
    const [counts] = await run<{ serverLimit: number; pending: number }>(
      `select l.server_limit as "serverLimit",
         (select count(*)::int from order_items i join orders o on o.id = i.order_id
          where i.adds_server_to = l.id and i.kind = 'server_slot' and o.status = 'pending') as pending
       from licences l where l.id = $1 for update`, [licence.id]);
    if (!counts || counts.serverLimit + counts.pending >= MAX_SERVERS) return { problem: 'maxSlots' };
    // Reuse a slot order this customer hasn't paid yet, so pressing twice doesn't open two.
    const [open] = await run<{ id: string }>(
      `select o.id::text from orders o join order_items i on i.order_id = o.id
       where o.user_id = $1 and i.adds_server_to = $2 and i.kind = 'server_slot' and o.status = 'pending' order by o.id desc limit 1`,
      [user.id, licence.id]);
    let order = open?.id;
    if (!order) {
      [{ id: order }] = await run<{ id: string }>('insert into orders (user_id, total_cents, currency) values ($1, $2, $3) returning id::text', [user.id, EXTRA_SLOT_CENTS, 'USD']);
      await run(
        `insert into order_items (order_id, product_id, name, price_cents, kind, adds_server_to) values ($1, $2, $3, $4, 'server_slot', $5)`,
        [order, licence.productId, `Extra server slot — ${licence.product}`, EXTRA_SLOT_CENTS, licence.id]);
    }
    await addPayment(run, order, EXTRA_SLOT_CENTS, found.coin, found.rate);
    return { order };
  });
}

/** Marks an order paid and applies what it earns — licences and any server-slot add-ons — together. Says no when it was already paid or refunded. */
export async function markPaid(run: Query, orderId: string, provider: string, reference: string): Promise<boolean> {
  const [paid] = await run(
    `update orders set status = 'paid', paid_at = now(), payment_provider = $2, payment_reference = $3 where id = $1 and status in ('pending', 'cancelled') returning id`,
    [orderId, provider, reference]);
  if (!paid) return false;
  await issueLicencesForOrder(orderId, run);
  await applyServerSlots(orderId, run);
  return true;
}

/** Raises a licence's server limit for each paid, not-yet-applied slot add-on in the order. Capped at the max, and applied only once. */
async function applyServerSlots(orderId: string, run: Query): Promise<void> {
  const items = await run<{ item: string; licence: string }>(
    `select i.id::text as item, i.adds_server_to::text as licence from order_items i
     where i.order_id = $1 and i.kind = 'server_slot' and i.slot_applied_at is null and i.adds_server_to is not null`, [orderId]);
  for (const { item, licence } of items) {
    await run('update licences set server_limit = least(server_limit + 1, $2) where id = $1', [licence, MAX_SERVERS]);
    await run('update order_items set slot_applied_at = now() where id = $1', [item]);
  }
}

// Looking for the money -------------------------------------------------------------

type Work = { coin: string; addresses: string[]; since: Date };

/** The coins somebody still has to pay in, with where and since when to look. */
const work = () => query<Work>(
  `select coin, array_agg(distinct address) as addresses, min(created_at) as since from (
     select coin, address, created_at from crypto_payments where open
     union all
     select coin, address, sent_at from crypto_transfers where state = 'new' and seen_at > now() - interval '3 days'
   ) waiting group by coin`);

/**
 * Looks for payments and settles what arrived. Safe to call as often as anyone likes and by anyone: a coin is only
 * looked at again after a pause, and what it does depends on the blockchain alone. The website's timer calls it
 * every minute (worker.mjs), and so do the payment pages that are open.
 */
export async function checkPayments(): Promise<void> {
  await tidy();
  const waiting = await work();
  if (!waiting.length) return;
  await query('insert into crypto_checks (coin, started_at) select unnest($1::text[]), to_timestamp(0) on conflict do nothing', [waiting.map(({ coin }) => coin)]);
  const turns = await query<{ coin: string; block: string }>(
    `update crypto_checks set started_at = now() where coin = any($1) and started_at < now() - $2::interval returning coin, block::text`, [waiting.map(({ coin }) => coin), PAUSE]);
  await Promise.all(turns.map(async ({ coin, block }) => {
    const known = coinOf(coin);
    const job = waiting.find((one) => one.coin === coin);
    if (!known || !job) return;
    try {
      await look(known, job, Number(block));
    } catch (error) {
      console.error(`Checking ${coin} failed:`, error);
      const problem = error instanceof Error ? error.message : String(error);
      // Refusals are usually over in seconds, so the next look needn't wait for the whole pause.
      await query(`update crypto_checks set problem = $2, started_at = now() - $3::interval + interval '5 seconds' where coin = $1`, [coin, problem.slice(0, 500), PAUSE]).catch(() => {});
    }
  }));
  await settleAll();
}

async function look(coin: Coin, { addresses, since }: Work, lastBlock: number): Promise<void> {
  const { transfers, block } = await scan(coin.id, { addresses, since, block: lastBlock });
  // Litecoin's miners set the clock, which can be off by up to two hours. Elsewhere only ours can be a little off.
  const from = since.getTime() - (coin.id === 'ltc' ? 120 : 2) * 60_000;
  // What came in before anyone was asked to pay is not ours to judge.
  const fresh = transfers.filter(({ sentAt }) => sentAt.getTime() >= from);
  await transaction(async (run) => {
    for (const one of fresh) {
      await run(
        `insert into crypto_transfers (coin, ref, txid, address, units, sent_at, confirmed_at) values ($1, $2, $3, $4, $5, $6, case when $7::boolean then now() end)
         on conflict (coin, ref) do update set seen_at = now(), confirmed_at = coalesce(crypto_transfers.confirmed_at, excluded.confirmed_at)`,
        [coin.id, one.ref, one.txid, one.address, one.units, one.sentAt, one.confirmed]);
    }
    // Only money sent after the amount was asked for. Otherwise someone could wait to be asked for the amount of an older payment.
    await run(
      `update crypto_transfers t set payment_id = p.id from crypto_payments p
       where t.coin = $1 and t.state = 'new' and t.payment_id is null and p.open and p.coin = t.coin and p.address = t.address and p.units = t.units and t.sent_at >= p.created_at - interval '2 minutes'`, [coin.id]);
    // Then money whose customer gave us the transaction. It may be a little off, such as by an exchange's fee. Anything further
    // off is for an admin: the addresses are public, so someone could name money that is not theirs.
    await run(
      `update crypto_transfers t set payment_id = p.id, state = 'new' from (
         select distinct on (t.id) t.id as transfer, p.id from crypto_transfers t
         join crypto_payments p on p.coin = t.coin and p.address = t.address and t.sent_at >= p.created_at - interval '2 minutes'
           and t.units between p.units * $2::numeric and p.units * $3::numeric
         join orders o on o.id = p.order_id and o.status = 'pending'
         join crypto_payments c on c.order_id = p.order_id and ${plain('c.claimed')} = ${plain('t.txid')}
         where t.coin = $1 and t.payment_id is null and t.state in ('new', 'look') order by t.id, p.id
       ) p where p.transfer = t.id`, [coin.id, ...CLOSE]);
    await run('update crypto_checks set finished_at = now(), problem = null, block = greatest(block, $2) where coin = $1', [coin.id, block]);
  });
}

/** Settles each confirmed transfer on its own, so that trouble with one never holds up the others. */
async function settleAll(): Promise<void> {
  const ready = await query<{ id: string }>(`select id::text from crypto_transfers where state = 'new' and confirmed_at is not null order by id`);
  for (const { id } of ready) {
    try {
      await transaction((run) => settle(run, id));
    } catch (error) {
      console.error(`Settling transfer ${id} failed:`, error);
    }
  }
}

async function settle(run: Query, id: string): Promise<void> {
  const [transfer] = await run<{ coin: string; ref: string; order: string | null; status: string | null; inTime: boolean; same: boolean }>(
    `select t.coin, t.ref, o.id::text as order, o.status, t.sent_at <= p.expires_at + $2::interval as "inTime",
       o.payment_provider = 'by hand' and ${plain('o.payment_reference')} = ${plain('t.txid')} as same
     from crypto_transfers t left join crypto_payments p on p.id = t.payment_id left join orders o on o.id = p.order_id
     where t.id = $1 and t.state = 'new' for update of t`, [id, GRACE]);
  if (!transfer) return; // someone else just did
  // A second payment, one for a closed order, or one at yesterday's price is for an admin to decide on.
  const good = transfer.same || transfer.order && transfer.status === 'pending' && (transfer.inTime || coinOf(transfer.coin)?.stable)
    && await markPaid(run, transfer.order, transfer.coin, transfer.ref);
  await run('update crypto_transfers set state = $2 where id = $1', [id, good ? 'used' : 'look']);
}

/** Frees the amounts nobody will send any more, and closes the orders that were never paid. */
const tidy = () => query(
  `with closed as (update crypto_payments set open = false where open and watch_until < now() returning order_id)
   update orders o set status = 'cancelled' where o.id in (select order_id from closed) and o.status = 'pending'
     and not exists (select from crypto_payments p where p.order_id = o.id and p.watch_until >= now())
     and not exists (select from crypto_payments p join crypto_transfers t on t.payment_id = p.id where p.order_id = o.id and t.state in ('new', 'look'))
     and not exists (select from crypto_payments p where p.order_id = o.id and p.claimed is not null)`);

// What the pages show -----------------------------------------------------------------

/**
 * Where an order stands. 'waiting' for the money, 'seen' but not confirmed, 'late' when the time ran out,
 * 'look' when an admin has to decide, and the rest as in the orders table.
 */
export type Stage = 'waiting' | 'seen' | 'late' | 'look' | 'paid' | 'cancelled' | 'refunded';
export type Bill = {
  id: string; stage: Stage; cents: number; currency: string; items: { name: string; category: string; slug: string }[];
  payment: { coin: string; address: string; units: string; expiresAt: Date; claimed: string | null } | null;
  /** The transaction that was found for it. */ transfer: { coin: string; txid: string } | null;
};

export async function billOf(userId: string, orderId: string): Promise<Bill | undefined> {
  const [row] = await query<Omit<Bill, 'stage'> & { status: 'pending' | 'paid' | 'cancelled' | 'refunded'; found: { coin: string; txid: string; state: string } | null; expired: boolean | null }>(
    `select o.id::text, o.status, o.total_cents as cents, o.currency,
       (select json_agg(json_build_object('name', i.name, 'category', p.category_id, 'slug', p.slug) order by i.id) from order_items i join products p on p.id = i.product_id where i.order_id = o.id) as items,
       (select json_build_object('coin', coin, 'address', address, 'units', units::text, 'expiresAt', expires_at, 'claimed', claimed)
        from crypto_payments where order_id = o.id order by chosen_at desc, id desc limit 1) as payment,
       (select expires_at < now() from crypto_payments where order_id = o.id order by chosen_at desc, id desc limit 1) as expired,
       -- An unconfirmed one that is gone from the network was replaced by its sender, and no longer counts.
       (select json_build_object('coin', t.coin, 'txid', t.txid, 'state', t.state) from crypto_transfers t join crypto_payments p on p.id = t.payment_id
        where p.order_id = o.id and t.state <> 'done' and (t.confirmed_at is not null or t.seen_at > now() - interval '15 minutes')
        order by t.state = 'used' desc, t.state = 'new' desc, t.id limit 1) as found
     from orders o where o.id = $1 and o.user_id = $2`, [orderId, userId]);
  if (!row) return;
  const { status, found, expired, ...bill } = row;
  const stage: Stage = status === 'cancelled' && found?.state === 'look' ? 'look' : status !== 'pending' ? status : found?.state === 'new' ? 'seen' : found?.state === 'look' ? 'look' : expired ? 'late' : 'waiting';
  // JSON has no dates.
  return { ...bill, stage, transfer: found && { coin: found.coin, txid: found.txid }, payment: bill.payment && { ...bill.payment, expiresAt: new Date(bill.payment.expiresAt) } };
}

/** The transaction ID out of what someone pasted, which can be a link. */
export const txidIn = (text: string) =>
  // Solana's are longer, and there capitals matter.
  text.match(/[1-9A-HJ-NP-Za-km-z]{86,88}/)?.[0] ?? text.match(/(?:0x)?[0-9a-f]{64}(?![0-9a-f])/i)?.[0].toLowerCase();

/** Keeps the transaction a customer says they sent. The next look at that coin uses it, and an admin sees it if that doesn't settle the order. */
export async function claim(userId: string, orderId: string, text: string): Promise<{ problem?: PayProblem }> {
  const txid = txidIn(text);
  if (!txid) return { problem: 'txid' };
  const [kept] = await query(
    `update crypto_payments set claimed = $3 where id = (
       select p.id from crypto_payments p join orders o on o.id = p.order_id where o.id = $1 and o.user_id = $2 and o.status = 'pending' order by p.chosen_at desc, p.id desc limit 1
     ) returning id`, [orderId, userId, txid]);
  return kept ? {} : { problem: 'settled' };
}

// For admins ------------------------------------------------------------------------------

export type LookRow = {
  id: string; coin: string; units: string; txid: string; at: Date;
  /** Of the payment it belongs to, if the amount matched one. */ order: string | null; status: string | null; username: string | null;
  /** The payment for which a customer named this transaction. */ claimedBy: string | null;
};
export const lookList = () => query<LookRow>(
  `select t.id::text, t.coin, t.units::text, t.txid, t.sent_at as at, o.id::text as order, o.status, u.username,
     (select c.order_id::text from crypto_payments c where ${plain('c.claimed')} = ${plain('t.txid')} order by c.id desc limit 1) as "claimedBy"
   from crypto_transfers t left join crypto_payments p on p.id = t.payment_id left join orders o on o.id = p.order_id left join users u on u.id = o.user_id
   where t.state = 'look' order by t.id desc limit 100`);

export type ClaimRow = { order: string; username: string; email: string; coin: string; units: string; cents: number; claimed: string; at: Date };
/** Customers who say they paid, for orders that are still open. */
export const claimList = () => query<ClaimRow>(
  `select o.id::text as order, u.username, u.email, p.coin, p.units::text, o.total_cents as cents, p.claimed, p.created_at as at
   from crypto_payments p join orders o on o.id = p.order_id join users u on u.id = o.user_id
   where p.claimed is not null and o.status = 'pending' order by p.id desc limit 100`);

export type CoinState = { coin: Coin; offered: boolean; waiting: number; checked: Date | null; problem: string | null };
export async function coinStates(): Promise<CoinState[]> {
  const rows = await query<{ coin: string; waiting: number; checked: Date | null; problem: string | null }>(
    `select coin, finished_at as checked, problem, (select count(*)::int from crypto_payments p join orders o on o.id = p.order_id where p.coin = c.coin and p.open and o.status = 'pending') as waiting from crypto_checks c`);
  return allCoins.map((coin) => {
    const row = rows.find((one) => one.coin === coin.id);
    return { coin, offered: Boolean(coin.address), waiting: row?.waiting ?? 0, checked: row?.checked ?? null, problem: row?.problem ?? null };
  });
}

export type PaymentRow = { coin: string; units: string; rate: string; at: Date; claimed: string | null };
export const paymentsOf = (orderId: string) => query<PaymentRow>(
  'select coin, units::text, usd_rate::text as rate, created_at as at, claimed from crypto_payments where order_id = $1 order by chosen_at desc, id desc', [orderId]);

export type ByHand = { problem?: string };

/** An admin says that money which arrived pays for an order. */
export const giveTransfer = (admin: User, transferId: string, orderId: string): Promise<ByHand> => transaction(async (run) => {
  const [transfer] = await run<{ coin: string; ref: string }>(`select coin, ref from crypto_transfers where id = $1 and state = 'look' for update`, [transferId]);
  if (!transfer) return { problem: 'This payment was already dealt with.' };
  if (!(await markPaid(run, orderId, transfer.coin, transfer.ref))) return { problem: `Order #${orderId} doesn't exist, or it is already paid or refunded.` };
  await run(`update crypto_transfers set state = 'used' where id = $1`, [transferId]);
  await note(run, admin, 'admin.order.paid', orderId);
  return {};
});

/** An admin has dealt with it in another way, such as by sending it back. */
export async function putAside(transferId: string): Promise<ByHand> {
  await query(`update crypto_transfers set state = 'done' where id = $1 and state = 'look'`, [transferId]);
  return {};
}

/** An admin saw the money themselves. The transaction is kept, so that it can't pay for a second order. */
export const paidByHand = (admin: User, orderId: string, text: string): Promise<ByHand> => transaction(async (run) => {
  const txid = txidIn(text);
  if (!txid) return { problem: 'Paste the transaction ID, or its link from the block explorer.' };
  const [used] = await run<{ id: string }>(
    `select id::text from orders where status in ('paid', 'refunded') and ${plain(`split_part(payment_reference, ':', 1)`)} = ${plain('$1')} and id <> $2 limit 1`, [txid, orderId]);
  if (used) return { problem: `This transaction already paid for order #${used.id}.` };
  if (!(await markPaid(run, orderId, 'by hand', txid))) return { problem: 'This order is already paid or refunded. Reload the page.' };
  await run(`update crypto_transfers set state = 'used' where ${plain('txid')} = ${plain('$1')} and state in ('new', 'look')
    and (payment_id is null or payment_id in (select id from crypto_payments where order_id = $2))`, [txid, orderId]);
  await note(run, admin, 'admin.order.paid', orderId);
  return {};
});

const note = (run: Query, admin: User, action: string, orderId: string) =>
  run('insert into activity (user_id, action, subject, details) values ($1, $2, $3, $4)', [admin.id, action, `order:${orderId}`, JSON.stringify({ name: `order #${orderId}` })]);
