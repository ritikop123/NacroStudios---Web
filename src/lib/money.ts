/** Cents as the buyer sees them, such as $9.99. */
export const money = (cents: number, currency = 'USD') => (cents / 100).toLocaleString('en-US', { style: 'currency', currency });
