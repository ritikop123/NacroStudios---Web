import 'server-only';
import { randomBytes } from 'node:crypto';
import type { Query } from './db';
import { query, transaction } from './db';

// A licence's life: 'active' works, 'suspended' is a temporary stop, 'revoked' is permanent.
// Only 'active' lets a server start. The plugin checks again on its next restart, so a change
// here never cuts off a game that is already running.
export type LicenceStatus = 'active' | 'suspended' | 'revoked';

// A plugin includes one server, and an owner may buy extra server slots up to this total per licence.
export const MAX_SERVERS = 3;
// What one extra server slot costs, in cents (USD).
export const EXTRA_SLOT_CENTS = 500;

export type LicenceServer = { id: string; label: string; ip: string; port: number; lastSeen: Date | null };
export type Licence = {
  id: string;
  key: string;
  productId: string;
  product: string;
  category: string;
  slug: string;
  serverLimit: number;
  status: LicenceStatus;
  expiresAt: Date | null;
  createdAt: Date;
  servers: LicenceServer[];
};

// Readable groups, from letters and digits that are hard to mix up (no O/0, I/1). 20 characters
// of key plus the "NS-" prefix clears the database's 20-character minimum with room to spare.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newLicenceKey(): string {
  const groups = Array.from({ length: 4 }, () => {
    const bytes = randomBytes(5);
    return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
  });
  return `NS-${groups.join('-')}`;
}

/** Makes one licence row. Pass a transaction's `query` so a key clash can be retried without side effects. */
async function insertLicence(
  run: Query,
  fields: { userId: string; productId: string; orderItemId: string | null; serverLimit: number },
): Promise<{ id: string; key: string }> {
  // A key clash (unique violation) is astronomically unlikely, but retry a few times rather than fail a sale.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    // "do nothing" instead of an error, which would end the transaction and make trying again useless.
    const [row] = await run<{ id: string; key: string }>(
      `insert into licences (licence_key, user_id, product_id, order_item_id, server_limit)
       values ($1, $2, $3, $4, $5) on conflict (licence_key) do nothing returning id::text, licence_key as key`,
      [newLicenceKey(), fields.userId, fields.productId, fields.orderItemId, fields.serverLimit],
    );
    if (row) return row;
  }
  throw new Error('Could not generate a unique licence key.');
}

/**
 * Creates the licences a paid order earns: one per order item whose product needs a licence
 * (its `server_limit` is set). Safe to call more than once for the same order — a licence already
 * made for an item is left as it is. Pass the transaction that marks the order paid, so that there
 * is never a paid order without its licences.
 */
export async function issueLicencesForOrder(orderId: string, run: Query): Promise<number> {
  const items = await run<{ orderItemId: string; userId: string; productId: string; serverLimit: number }>(
    `select i.id::text as "orderItemId", o.user_id::text as "userId", i.product_id::text as "productId", p.server_limit as "serverLimit"
     from order_items i
     join orders o on o.id = i.order_id
     join products p on p.id = i.product_id
     where i.order_id = $1 and o.status = 'paid' and i.kind = 'product' and p.server_limit is not null
       and not exists (select 1 from licences l where l.order_item_id = i.id)`,
    [orderId],
  );
  for (const item of items) await insertLicence(run, item);
  return items.length;
}

/** Grants a licence to an account by hand (no order behind it). Used by the admin dashboard and, later, support. */
export async function grantLicence(fields: { userId: string; productId: string; serverLimit?: number }): Promise<{ id: string; key: string }> {
  return transaction(async (run) => {
    const [product] = await run<{ serverLimit: number | null }>('select server_limit as "serverLimit" from products where id = $1', [fields.productId]);
    if (!product) throw new Error('No such product.');
    const limit = fields.serverLimit ?? product.serverLimit ?? 1;
    return insertLicence(run, { userId: fields.userId, productId: fields.productId, orderItemId: null, serverLimit: limit });
  });
}

const serversOf = `coalesce((
  select json_agg(json_build_object('id', s.id::text, 'label', s.label, 'ip', host(s.ip), 'port', s.port, 'lastSeen', s.last_seen_at) order by s.id)
  from licence_servers s where s.licence_id = l.id), '[]')`;

/** Every licence an account holds, newest first, with its servers. */
export async function licencesOf(userId: string): Promise<Licence[]> {
  return query<Licence>(
    `select l.id::text, l.licence_key as key, l.product_id::text as "productId", p.name as product, p.category_id as category, p.slug,
       l.server_limit as "serverLimit", l.status, l.expires_at as "expiresAt", l.created_at as "createdAt",
       ${serversOf} as servers
     from licences l join products p on p.id = l.product_id
     where l.user_id = $1 order by l.created_at desc, l.id desc`,
    [userId],
  );
}

export type SlotStatus = {
  licenceId: string; product: string; category: string; slug: string;
  serverLimit: number;
  /** Slot add-ons for this licence that are bought but not yet paid. */ pending: number;
  /** Whether another server slot can still be bought (limit + pending below the max). */ canAdd: boolean;
};

const slotRow = `l.id::text as "licenceId", p.name as product, p.category_id as category, p.slug, l.server_limit as "serverLimit",
  (select count(*)::int from order_items i join orders o on o.id = i.order_id
   where i.adds_server_to = l.id and i.kind = 'server_slot' and o.status = 'pending') as pending`;

const asStatus = (row: (Omit<SlotStatus, 'canAdd'>) | undefined): SlotStatus | null =>
  row ? { ...row, canAdd: row.serverLimit + row.pending < MAX_SERVERS } : null;

/** The account's active licence for a product, with whether it can take another server slot. Null when they don't own it. */
export async function slotStatusForProduct(userId: string, productId: string): Promise<SlotStatus | null> {
  const [row] = await query<Omit<SlotStatus, 'canAdd'>>(
    `select ${slotRow} from licences l join products p on p.id = l.product_id
     where l.user_id = $1 and l.product_id = $2 and l.status = 'active'
     order by l.created_at desc, l.id desc limit 1`, [userId, productId]);
  return asStatus(row);
}

/** The same, found by the licence's id — for the extra-server checkout page. */
export async function slotStatusForLicence(userId: string, licenceId: string): Promise<SlotStatus | null> {
  if (!/^[1-9]\d{0,17}$/.test(licenceId)) return null;
  const [row] = await query<Omit<SlotStatus, 'canAdd'>>(
    `select ${slotRow} from licences l join products p on p.id = l.product_id
     where l.user_id = $1 and l.id = $2 and l.status = 'active' limit 1`, [userId, licenceId]);
  return asStatus(row);
}
