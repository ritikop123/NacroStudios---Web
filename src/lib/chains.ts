import 'server-only';
import type { Coin, CoinId } from '@/content/coins';

// Reads public block explorers and nodes, to see what arrived at our addresses and what a coin is worth.
// All of these work without a key, but refuse now and then (429), as Cloudflare's addresses are shared by many websites. So
// scan() asks again, and what it missed is read the next time. TRONGRID_API_KEY, BSC_RPC_URL and SOLANA_RPC_URL are optional and raise the limits.

/** Money that arrived. `ref` is the transaction and the place in it. `confirmed` means it won't be undone any more. */
export type Transfer = { ref: string; txid: string; address: string; units: string; sentAt: Date; confirmed: boolean };
export type Scan = { transfers: Transfer[]; /** The last block read, for coins read block by block. */ block: number; /** Why only a part was read. */ problem?: string };
type Ask = { addresses: string[]; since: Date; block: number; /** Transactions that customers say are theirs. */ claimed: string[] };

const USDT_TRON = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';
const USDT_BSC = '0x55d398326f99059ff775485246999027b3197955';
const TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

async function json<T>(url: string, options: RequestInit = {}): Promise<T> {
  const answer = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000), ...options });
  // Without the address, which can hold a key.
  if (!answer.ok) throw new Error(`${new URL(url).host} answered ${answer.status}`);
  return answer.json() as Promise<T>;
}

/** The first of several places that answers. */
async function firstOf<T>(places: string[], ask: (place: string) => Promise<T>): Promise<T> {
  const problems: string[] = [];
  for (const place of places) {
    try {
      return await ask(place);
    } catch (error) {
      problems.push(error instanceof Error ? error.message : String(error));
    }
  }
  throw new Error(problems.join('; '));
}

// Litecoin ----------------------------------------------------------------------

type EsploraTx = {
  txid: string; status: { confirmed: boolean; block_height?: number; block_time?: number };
  vin: { prevout: { scriptpubkey_address?: string } | null }[]; vout: { scriptpubkey_address?: string; value: number }[];
};
const LITECOIN = 'https://litecoinspace.org/api';
const CONFIRMATIONS = 3;

async function ltc({ addresses }: Ask): Promise<Scan> {
  const transfers: Transfer[] = [];
  const top = await json<number>(`${LITECOIN}/blocks/tip/height`);
  for (const address of addresses) {
    for (const tx of await json<EsploraTx[]>(`${LITECOIN}/address/${address}/txs`)) {
      // Change that comes back after spending from our own address is not a payment.
      if (tx.vin.some(({ prevout }) => prevout?.scriptpubkey_address === address)) continue;
      const { confirmed, block_height = 0, block_time } = tx.status;
      tx.vout.forEach((out, i) => {
        if (out.scriptpubkey_address !== address) return;
        transfers.push({
          ref: `${tx.txid}:${i}`, txid: tx.txid, address, units: String(out.value),
          sentAt: confirmed && block_time ? new Date(block_time * 1000) : new Date(),
          confirmed: confirmed && top - block_height + 1 >= CONFIRMATIONS,
        });
      });
    }
  }
  return { transfers, block: 0 };
}

// USDT on Tron ------------------------------------------------------------------

type TronPage = { success: boolean; data: { transaction_id: string; token_info: { address: string }; block_timestamp: number; to: string; type: string; value: string }[] };

async function tron({ addresses, since }: Ask): Promise<Scan> {
  const key = process.env.TRONGRID_API_KEY;
  const transfers: Transfer[] = [];
  for (const address of addresses) {
    const words = new URLSearchParams({ only_to: 'true', only_confirmed: 'true', limit: '200', contract_address: USDT_TRON, min_timestamp: String(since.getTime()) });
    const page = await json<TronPage>(`https://api.trongrid.io/v1/accounts/${address}/transactions/trc20?${words}`, key ? { headers: { 'TRON-PRO-API-KEY': key } } : {});
    if (!page.success) throw new Error('api.trongrid.io refused the question');
    for (const move of page.data) {
      // Anyone can make a token that calls itself USDT, so the contract decides.
      if (move.token_info.address !== USDT_TRON || move.to !== address || move.type !== 'Transfer') continue;
      // It doesn't say the place in the transaction. The amount tells two moves in one apart, as open payments never share one.
      transfers.push({ ref: `${move.transaction_id}:${move.value}`, txid: move.transaction_id, address, units: move.value, sentAt: new Date(move.block_timestamp), confirmed: true });
    }
  }
  return { transfers, block: 0 };
}

// USDT on BNB Smart Chain ---------------------------------------------------------

type Log = { address: string; topics: string[]; data: string; blockNumber: string; transactionHash: string; logIndex: string; blockTimestamp?: string; removed?: boolean };

async function node<T>(place: string, method: string, params: unknown[], orNothing = false): Promise<T> {
  const answer = await json<{ result?: T; error?: { message: string } }>(place, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  if (orNothing && answer.result === null) return null as T;
  if (answer.error || answer.result === undefined || answer.result === null) throw new Error(`${new URL(place).host}: ${answer.error?.message ?? 'no answer'}`);
  return answer.result;
}

const hex = (number: number) => `0x${number.toString(16)}`;
/** Nodes read this many blocks at a time, and the free ones refuse to look back much further than `BACK`. */
const STRETCH = 4000;
const BACK = 9000;
/** Blocks after which one is final. */
const SETTLED = 15;
/** Faster than the chain really is, so that no block is missed. */
const SECONDS_PER_BLOCK = 0.2;
/** Read as well, in case our clock is a little off. */
const SPARE = 600;

/** A transfer out of a log, if it is USDT for one of our addresses. */
function usdtIn(log: Log, addresses: string[]): { address: string; ref: string; txid: string; units: string } | undefined {
  const address = addresses.find((one) => log.topics[2]?.toLowerCase().endsWith(one.slice(2).toLowerCase()));
  if (log.removed || log.address.toLowerCase() !== USDT_BSC || log.topics[0] !== TRANSFER || !address) return;
  return { address, ref: `${log.transactionHash}:${Number(log.logIndex)}`, txid: log.transactionHash, units: BigInt(log.data).toString() };
}

/**
 * The transactions customers gave us. Only few free nodes can search for payments, and those can refuse for many minutes.
 * Binance's own nodes can't search, but do show a transaction, and hardly refuse.
 */
async function bscClaimed({ addresses, claimed }: Ask): Promise<Transfer[]> {
  if (!claimed.length) return [];
  const places = ['https://bsc-dataseed.bnbchain.org', 'https://bsc-dataseed.binance.org', 'https://bsc-rpc.publicnode.com'];
  return firstOf(places, async (place) => {
    const top = Number(await node<string>(place, 'eth_blockNumber', [])) - SETTLED;
    const found = await Promise.all(claimed.map(async (txid) => {
      const receipt = await node<{ status: string; blockNumber: string; logs: Log[] } | null>(place, 'eth_getTransactionReceipt', [txid.startsWith('0x') ? txid : `0x${txid}`], true);
      const ours = receipt?.status === '0x1' ? receipt.logs.flatMap((log) => usdtIn(log, addresses) ?? []) : [];
      if (!receipt || !ours.length) return [];
      const { timestamp } = await node<{ timestamp: string }>(place, 'eth_getBlockByNumber', [receipt.blockNumber, false]);
      return ours.map((one) => ({ ...one, sentAt: new Date(Number(timestamp) * 1000), confirmed: Number(receipt.blockNumber) <= top }));
    }));
    return found.flat();
  });
}

async function bsc(ask: Ask): Promise<Scan> {
  const [named, searched] = await Promise.allSettled([bscClaimed(ask), bscSearch(ask)]);
  if (named.status === 'rejected') console.error('BEP20: looking up transaction IDs failed:', named.reason);
  const transfers = named.status === 'fulfilled' ? named.value : [];
  if (searched.status === 'fulfilled') return { transfers: [...transfers, ...searched.value.transfers], block: searched.value.block };
  if (!transfers.length) throw searched.reason;
  // The blocks were not searched, so the next look starts at the same one.
  return { transfers, block: ask.block, problem: searched.reason instanceof Error ? searched.reason.message : String(searched.reason) };
}

async function bscSearch({ addresses, since, block }: Ask): Promise<Scan> {
  const places = [...(process.env.BSC_RPC_URL ? [process.env.BSC_RPC_URL] : []), 'https://bsc-rpc.publicnode.com', 'https://rpc-bnb.blockmachine.io'];
  return firstOf(places, async (place) => {
    const top = Number(await node<string>(place, 'eth_blockNumber', [])) - SETTLED;
    const earliest = top - Math.ceil((Date.now() - since.getTime()) / 1000 / SECONDS_PER_BLOCK) - SPARE;
    const from = Math.max(block + 1, earliest, top - BACK);
    if (block && from > block + 1 && earliest <= block) console.error(`BEP20: blocks ${block + 1} to ${from - 1} were not checked for payments.`);
    const transfers: Transfer[] = [];
    for (let start = from; start <= top; start += STRETCH) {
      const logs = await node<Log[]>(place, 'eth_getLogs', [{
        address: USDT_BSC, fromBlock: hex(start), toBlock: hex(Math.min(start + STRETCH - 1, top)),
        topics: [TRANSFER, null, addresses.map((address) => `0x${address.slice(2).toLowerCase().padStart(64, '0')}`)],
      }]);
      for (const log of logs) {
        const ours = usdtIn(log, addresses);
        if (!ours) continue;
        const time = log.blockTimestamp ?? (await node<{ timestamp: string }>(place, 'eth_getBlockByNumber', [log.blockNumber, false])).timestamp;
        transfers.push({ ...ours, sentAt: new Date(Number(time) * 1000), confirmed: true });
      }
    }
    return { transfers, block: Math.max(block, top) };
  });
}

// Solana ----------------------------------------------------------------------------

type Signature = { signature: string; slot: number; blockTime: number | null; err: unknown };
type SolanaTx = {
  meta: { err: unknown; preBalances: number[]; postBalances: number[]; loadedAddresses?: { writable: string[]; readonly: string[] } } | null;
  transaction: { message: { accountKeys: string[] } };
};
/** Every transaction is a question of its own, and a website on Cloudflare may only ask so many at a time. The rest wait for the next look. */
const AT_ONCE = 15;

async function solana({ addresses, since, block }: Ask): Promise<Scan> {
  const places = [...(process.env.SOLANA_RPC_URL ? [process.env.SOLANA_RPC_URL] : []), 'https://solana-rpc.publicnode.com', 'https://api.mainnet-beta.solana.com'];
  return firstOf(places, async (place) => {
    // Only what can't be undone any more.
    const commitment = 'finalized';
    const found: (Signature & { address: string })[] = [];
    for (const address of addresses) {
      const signatures = await node<Signature[]>(place, 'getSignaturesForAddress', [address, { limit: 500, commitment }]);
      found.push(...signatures.filter(({ slot, blockTime }) => slot > block && (blockTime === null || blockTime * 1000 >= since.getTime() - 120_000)).map((one) => ({ ...one, address })));
    }
    found.sort((a, b) => a.slot - b.slot);
    const now = found.slice(0, AT_ONCE);
    const transfers: Transfer[] = [];
    // Version 1 is the newest kind of transaction, and most are. A node refuses the ones we don't say we can read.
    for (const { signature, blockTime, err, address } of now) {
      if (err) continue;
      const { meta, transaction } = await node<SolanaTx>(place, 'getTransaction', [signature, { encoding: 'json', commitment, maxSupportedTransactionVersion: 1 }]);
      if (!meta || meta.err) continue;
      const accounts = [...transaction.message.accountKeys, ...(meta.loadedAddresses?.writable ?? []), ...(meta.loadedAddresses?.readonly ?? [])];
      const at = accounts.indexOf(address);
      // What our balance grew by, however the money was moved. Tokens are not in it.
      const units = at < 0 ? 0 : meta.postBalances[at] - meta.preBalances[at];
      if (units > 0) transfers.push({ ref: signature, txid: signature, address, units: String(units), sentAt: blockTime ? new Date(blockTime * 1000) : new Date(), confirmed: true });
    }
    const last = now.at(-1)?.slot ?? 0;
    // The next one can be in the same slot as the last, so that slot is read again.
    const more = found.length > now.length && found[now.length].slot === last && now[0].slot < last;
    return { transfers, block: Math.max(block, more ? last - 1 : last) };
  });
}

// ---------------------------------------------------------------------------------------

const scans: Record<CoinId, (ask: Ask) => Promise<Scan>> = { ltc, sol: solana, 'usdt-trc20': tron, 'usdt-bep20': bsc };

/** What arrived at these addresses since a moment, and maybe some from before it. */
export async function scan(coin: CoinId, ask: Ask): Promise<Scan> {
  const { transfers, ...rest } = await scans[coin](ask).catch(async () => {
    await new Promise((done) => setTimeout(done, 2000));
    return scans[coin](ask);
  });
  // Tricksters send nothing at all, so that their own address shows up in a wallet's history.
  return { transfers: transfers.filter(({ units }) => /^[1-9]\d*$/.test(units)), ...rest };
}

const names: Partial<Record<CoinId, string>> = { ltc: 'litecoin', sol: 'solana' };

/** Dollars for one coin right now. */
export async function usdRate(coin: Coin): Promise<number> {
  if (coin.stable) return 1;
  return firstOf(['coinbase', 'coingecko'], async (place) => {
    const found = place === 'coinbase'
      ? Number((await json<{ data: { amount: string } }>(`https://api.coinbase.com/v2/prices/${coin.symbol}-USD/spot`)).data.amount)
      : (await json<Record<string, { usd: number }>>(`https://api.coingecko.com/api/v3/simple/price?ids=${names[coin.id]}&vs_currencies=usd`))[names[coin.id]!]?.usd;
    if (!(found > 0)) throw new Error(`${place} has no price for ${coin.symbol}`);
    return found;
  });
}
