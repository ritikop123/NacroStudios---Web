// The coins customers can pay with. A coin without an address is not offered.
// Only public receiving addresses belong here, never a private key or recovery phrase. They are kept in the code
// and not in the dashboard, so that nobody who gets into an admin account can send the shop's money elsewhere.

export type CoinId = 'usdt-trc20' | 'usdt-bep20' | 'ltc' | 'btc' | 'eth';
export type Coin = {
  id: CoinId; name: string; symbol: string; network: string; address: string;
  /** The smallest unit has this many decimals, and customers see this many. */ decimals: number; shown: number;
  /** Always worth one dollar, so a late payment is still the right amount. */ stable: boolean;
  /** How long it usually takes. */ wait: string;
  /** What goes wrong most often. */ care: string;
  /** Where a transaction can be looked up. */ explorer: string;
};

export const allCoins: Coin[] = [
  {
    id: 'usdt-trc20', name: 'USDT (TRC20)', symbol: 'USDT', network: 'Tron (TRC20)', address: '', decimals: 6, shown: 4, stable: true,
    wait: 'about 2 minutes', care: 'Send USDT on the Tron network only. USDT sent on another network will not arrive.', explorer: 'https://tronscan.org/#/transaction/',
  },
  {
    id: 'usdt-bep20', name: 'USDT (BEP20)', symbol: 'USDT', network: 'BNB Smart Chain (BEP20)', address: '', decimals: 18, shown: 4, stable: true,
    wait: 'about 1 minute', care: 'Send USDT on BNB Smart Chain only. USDT sent on another network will not arrive.', explorer: 'https://bscscan.com/tx/',
  },
  {
    id: 'ltc', name: 'Litecoin', symbol: 'LTC', network: 'Litecoin', address: '', decimals: 8, shown: 6, stable: false,
    wait: 'about 10 minutes', care: 'Send LTC on the Litecoin network only.', explorer: 'https://litecoinspace.org/tx/',
  },
  {
    id: 'btc', name: 'Bitcoin', symbol: 'BTC', network: 'Bitcoin', address: '', decimals: 8, shown: 8, stable: false,
    wait: '10 to 60 minutes', care: 'Send BTC on the Bitcoin network only, not Lightning.', explorer: 'https://mempool.space/tx/',
  },
  {
    id: 'eth', name: 'Ethereum', symbol: 'ETH', network: 'Ethereum (ERC20)', address: '', decimals: 18, shown: 7, stable: false,
    wait: 'about 5 minutes', care: 'Send ETH on the Ethereum network only, not Base, Arbitrum or another one.', explorer: 'https://etherscan.io/tx/',
  },
];

export const coins = allCoins.filter(({ address }) => address);
/** Also finds a coin that is no longer offered, for old orders. */
export const coinOf = (id: string) => allCoins.find((coin) => coin.id === id);

/** How long a customer has to send the money, in minutes. */
export const MINUTES = 60;

/** The smallest units as customers see them, such as 9.9937. Never rounded: what is shown is what is asked. */
export function amountOf(units: string, coin: Coin): string {
  const digits = units.padStart(coin.decimals + 1, '0');
  const decimals = digits.slice(-coin.decimals).replace(/0+$/, '');
  return `${digits.slice(0, -coin.decimals)}${decimals && `.${decimals}`}`;
}

export const checkout = {
  title: 'Checkout',
  choose: 'Choose how to pay',
  pay: 'Continue to payment',
  busy: 'One moment…',
  none: 'We can’t take payments right now. Please come back later.',
  note: 'We add a few cents or less to the price. That gives your order an amount of its own, which is how we recognise your payment.',
};

export const payProblems = {
  gone: 'This product is no longer for sale.',
  coin: 'Choose a coin to pay with.',
  tooMany: 'You started a lot of payments in a short time. Wait an hour, then try again.',
  rate: 'We couldn’t get the current price of this coin. Try again in a moment, or pay with USDT.',
  settled: 'This order no longer needs a payment. Reload the page.',
  txid: 'Paste the whole transaction ID, or its link from the block explorer.',
  failed: 'Something went wrong on our side. Try again in a moment.',
};
export type PayProblem = keyof typeof payProblems;
