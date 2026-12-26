/** Cents as the buyer sees them, such as $9.99. */
export const money = (cents: number, currency = 'USD') => (cents / 100).toLocaleString('en-US', { style: 'currency', currency });

/** What a product costs, in the shop. */
export const price = (cents: number, currency?: string) => (cents === 0 ? 'Free' : money(cents, currency));
