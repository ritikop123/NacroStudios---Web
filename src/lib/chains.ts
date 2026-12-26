import 'server-only';
import type { Coin, CoinId } from '@/content/coins';

// Reads public block explorers and nodes, to see what arrived at our addresses and what a coin is worth.
// All of these work without a key. The keys and BSC_RPC_URL are optional and make the limits higher.

/** Money that arrived. `ref` is the transaction and the place in it. `confirmed` means it won't be undone any more. */
export type Transfer = { ref: string; txid: string; address: string; units: string; sentAt: Date; confirmed: boolean };
export type Scan = { transfers: Transfer[]; /** The last block read, for coins read block by block. */ block: number };
type Ask = { addresses: string[]; since: Date; block: number };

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

// Bitcoin and Litecoin --------------------------------------------------------

type EsploraTx = {
  txid: string; status: { confirmed: boolean; block_height?: number; block_time?: number };
  vin: { prevout: { scriptpubkey_address?: string } | null }[]; vout: { scriptpubkey_address?: string; value: number }[];
};

const esplora = (places: string[], confirmations: number) => ({ addresses }: Ask) =>
  firstOf(places, async (place): Promise<Scan> => {
    const transfers: Transfer[] = [];
    const top = confirmations > 1 ? await json<number>(`${place}/blocks/tip/height`) : 0;
    for (const address of addresses) {
      for (const tx of await json<EsploraTx[]>(`${place}/address/${address}/txs`)) {
        // Change that comes back after spending from our own address is not a payment.
        if (tx.vin.some(({ prevout }) => prevout?.scriptpubkey_address === address)) continue;
        const { confirmed, block_height = 0, block_time } = tx.status;
        tx.vout.forEach((out, i) => {
          if (out.scriptpubkey_address !== address) return;
          transfers.push({
            ref: `${tx.txid}:${i}`, txid: tx.txid, address, units: String(out.value),
            sentAt: confirmed && block_time ? new Date(block_time * 1000) : new Date(),
            confirmed: confirmed && (confirmations <= 1 || top - block_height + 1 >= confirmations),
          });
        });
      }
    }
    return { transfers, block: 0 };
  });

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

async function node<T>(place: string, method: string, params: unknown[]): Promise<T> {
  const answer = await json<{ result?: T; error?: { message: string } }>(place, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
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

async function bsc({ addresses, since, block }: Ask): Promise<Scan> {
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
        const address = addresses.find((one) => log.topics[2]?.toLowerCase().endsWith(one.slice(2).toLowerCase()));
        if (log.removed || log.address.toLowerCase() !== USDT_BSC || log.topics[0] !== TRANSFER || !address) continue;
        const time = log.blockTimestamp ?? (await node<{ timestamp: string }>(place, 'eth_getBlockByNumber', [log.blockNumber, false])).timestamp;
        transfers.push({
          ref: `${log.transactionHash}:${Number(log.logIndex)}`, txid: log.transactionHash, address, units: BigInt(log.data).toString(),
          sentAt: new Date(Number(time) * 1000), confirmed: true,
        });
      }
    }
    return { transfers, block: Math.max(block, top) };
  });
}

// Ethereum --------------------------------------------------------------------------

type EthMove = { hash?: string; /** Blockscout's name for it in the second list. */ transactionHash?: string; timeStamp: string; to: string; value: string; isError: string; txreceipt_status?: string };
/** About 15 blocks. */
const ETH_SETTLED = 180_000;

async function eth({ addresses, since }: Ask): Promise<Scan> {
  const key = process.env.ETHERSCAN_API_KEY;
  const places = [...(key ? [`https://api.etherscan.io/v2/api?chainid=1&apikey=${key}`] : []), 'https://eth.blockscout.com/api?'];
  return firstOf(places, async (place) => {
    const transfers: Transfer[] = [];
    for (const address of addresses) {
      // Many exchanges pay out through a contract, and those payments are only in the second list.
      for (const action of ['txlist', 'txlistinternal']) {
        const answer = await json<{ status: string; message: string; result: EthMove[] | string | null }>(
          `${place}&module=account&action=${action}&address=${address}&page=1&offset=100&sort=desc`);
        if (!Array.isArray(answer.result)) {
          if (/^No .*found/i.test(answer.message)) continue;
          throw new Error(`${new URL(place).host}: ${answer.message}`);
        }
        for (const move of answer.result) {
          const sentAt = new Date(Number(move.timeStamp) * 1000);
          if (move.to?.toLowerCase() !== address.toLowerCase() || move.isError !== '0' || move.txreceipt_status === '0' || sentAt < since) continue;
          const txid = move.hash ?? move.transactionHash;
          if (!txid) continue;
          // Named by the amount, as on Tron: the explorers don't agree on another name for the place in a transaction.
          transfers.push({ ref: `${txid}:${move.value}`, txid, address, units: move.value, sentAt, confirmed: Date.now() - sentAt.getTime() > ETH_SETTLED });
        }
      }
    }
    return { transfers, block: 0 };
  });
}

// ---------------------------------------------------------------------------------------

const scans: Record<CoinId, (ask: Ask) => Promise<Scan>> = {
  btc: esplora(['https://mempool.space/api', 'https://blockstream.info/api'], 1),
  ltc: esplora(['https://litecoinspace.org/api'], 3),
  'usdt-trc20': tron,
  'usdt-bep20': bsc,
  eth,
};

/** What arrived at these addresses since a moment, and maybe some from before it. */
export async function scan(coin: CoinId, ask: Ask): Promise<Scan> {
  const { transfers, block } = await scans[coin](ask);
  // Tricksters send nothing at all, so that their own address shows up in a wallet's history.
  return { transfers: transfers.filter(({ units }) => /^[1-9]\d*$/.test(units)), block };
}

const names: Partial<Record<CoinId, string>> = { btc: 'bitcoin', ltc: 'litecoin', eth: 'ethereum' };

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
