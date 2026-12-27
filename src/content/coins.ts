// The coins customers can pay with. A coin without an address is not offered.
// Only public receiving addresses belong here, never a private key or recovery phrase. They are kept in the code
// and not in the dashboard, so that nobody who gets into an admin account can send the shop's money elsewhere.

export type CoinId = 'usdt-trc20' | 'usdt-bep20' | 'ltc' | 'sol';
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
    id: 'usdt-trc20', name: 'USDT (TRC20)', symbol: 'USDT', network: 'Tron (TRC20)', address: 'TQHBa2EYvGm4ypi9PyuMKoB2fDQSp1zYDr', decimals: 6, shown: 4, stable: true,
    wait: 'about 2 minutes', care: 'Send USDT on the Tron network only. USDT sent on another network will not arrive.', explorer: 'https://tronscan.org/#/transaction/',
  },
  {
    id: 'usdt-bep20', name: 'USDT (BEP20)', symbol: 'USDT', network: 'BNB Smart Chain (BEP20)', address: '0x0cedbfaff726b793423c666e83ba90adad7cbaf6', decimals: 18, shown: 4, stable: true,
    wait: 'about 1 minute', care: 'Send USDT on BNB Smart Chain only. USDT sent on another network will not arrive.', explorer: 'https://bscscan.com/tx/',
  },
  {
    id: 'ltc', name: 'Litecoin', symbol: 'LTC', network: 'Litecoin', address: 'LWh8aKDtEd7PpkZbENYX8qZXsxCoWEKYiw', decimals: 8, shown: 6, stable: false,
    wait: 'about 10 minutes', care: 'Don’t send with MWEB, Litecoin’s private transfer. Turn it off in your wallet first, or your coins may be lost.', explorer: 'https://litecoinspace.org/tx/',
  },
  {
    id: 'sol', name: 'Solana', symbol: 'SOL', network: 'Solana', address: '9GY85d1PVupHRRGQhLAK34UbZD6WYraEQmZkCCDsRpPV', decimals: 9, shown: 6, stable: false,
    wait: 'about 1 minute', care: 'Send SOL itself on the Solana network, not USDT, USDC or another token.', explorer: 'https://solscan.io/tx/',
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
  slotTitle: 'Add a server',
  slotPay: 'Continue to payment',
  slotItem: 'Extra server slot',
  slotAbout: (product: string, servers: number) => `One more server for your ${product} licence. It will cover ${servers} servers in all.`,
};

export const payProblems = {
  gone: 'This product is no longer for sale.',
  coin: 'Choose a coin to pay with.',
  tooMany: 'You started a lot of payments in a short time. Wait an hour, then try again.',
  rate: 'We couldn’t get the current price of this coin. Try again in a moment, or pay with USDT.',
  settled: 'This order no longer needs a payment. Reload the page.',
  txid: 'Paste the whole transaction ID, or its link from the block explorer.',
  owned: 'You already own this. Add a server to your licence from its product page instead.',
  notOwned: 'You need to own this plugin before adding a server to it.',
  maxSlots: 'This licence already has the most servers it can have.',
  failed: 'Something went wrong on our side. Try again in a moment.',
};
export type PayProblem = keyof typeof payProblems;
