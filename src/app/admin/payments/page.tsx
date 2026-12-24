import type { Metadata } from 'next';
import Link from 'next/link';
import { TransferSteps } from '@/components/admin/Payments';
import { When } from '@/components/admin/When';
import { amountOf, coinOf } from '@/content/coins';
import { money } from '@/lib/money';
import { claimList, coinStates, lookList, type LookRow } from '@/lib/payments';
import { requireAdmin } from '@/lib/session';

export const metadata: Metadata = { title: 'Payments' };

const amount = (units: string, id: string) => {
  const coin = coinOf(id);
  return coin ? `${amountOf(units, coin)} ${coin.symbol}` : units;
};
function why({ order, status, claimedBy }: LookRow) {
  if (claimedBy) return `The customer of order #${claimedBy} says this is their payment.`;
  if (!order) return 'No open order asked for this amount. It may not be from a customer.';
  if (status === 'paid') return `Order #${order} was already paid, so this is a second payment.`;
  if (status === 'pending') return `It came too late for order #${order}, so check that it's still worth the price.`;
  return `Order #${order} was already closed when it came.`;
}
const Transaction = ({ coin, txid }: { coin: string; txid: string }) => (
  <a href={(coinOf(coin)?.explorer ?? '') + txid} target="_blank" rel="noreferrer">{txid.slice(0, 10)}…{txid.slice(-6)}</a>
);

export default async function Payments() {
  await requireAdmin();
  const [look, claims, states] = await Promise.all([lookList(), claimList(), coinStates()]);
  return (
    <>
      <h1>Payments</h1>
      <section>
        <h2>Money that needs you</h2>
        {look.length ? (
          <table className="rows">
            <thead><tr><th scope="col">Received</th><th scope="col">Why it&apos;s here</th><th scope="col">What to do</th></tr></thead>
            <tbody>
              {look.map((row) => (
                <tr key={row.id}>
                  <th scope="row">{amount(row.units, row.coin)}<small>{coinOf(row.coin)?.name}, <When at={row.at} /></small><small><Transaction {...row} /></small></th>
                  <td data-label="Why">{why(row)}{row.username && <small>{row.username}</small>}</td>
                  <td data-label="To do"><TransferSteps id={row.id} order={row.claimedBy ?? (row.status === 'pending' || row.status === 'cancelled' ? row.order : null)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="empty">Nothing to do. Payments that match an order are settled automatically.</p>}
      </section>
      {claims.length > 0 && (
        <section>
          <h2>Customers who say they paid</h2>
          <table className="rows">
            <thead><tr><th scope="col">Order</th><th scope="col">Customer</th><th scope="col">Asked for</th><th scope="col">Transaction</th></tr></thead>
            <tbody>
              {claims.map((row) => (
                <tr key={row.order + row.claimed}>
                  <th scope="row"><Link href={`/admin/orders/${row.order}`}>#{row.order}</Link><small><When at={row.at} /></small></th>
                  <td data-label="Customer">{row.username}<small>{row.email}</small></td>
                  <td data-label="Asked for">{amount(row.units, row.coin)}<small>{coinOf(row.coin)?.name}, {money(row.cents)}</small></td>
                  <td data-label="Transaction"><Transaction coin={row.coin} txid={row.claimed} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      <section>
        <h2>Coins</h2>
        <table className="rows">
          <thead><tr><th scope="col">Coin</th><th scope="col">Address</th><th scope="col">Waiting</th><th scope="col">Last looked</th></tr></thead>
          <tbody>
            {states.map(({ coin, offered, waiting, checked, problem }) => (
              <tr key={coin.id}>
                <th scope="row">{coin.name}</th>
                <td data-label="Address">{offered ? <code>{coin.address}</code> : 'No address yet, so customers can\'t choose it'}</td>
                <td data-label="Waiting">{waiting}</td>
                <td data-label="Last looked">{checked ? <When at={checked} /> : 'Not yet'}{problem && <small className="field-error">Not working right now: {problem}</small>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>We only look while someone has a payment open. The addresses are in the website&apos;s code, so they can&apos;t be changed from here.</p>
      </section>
    </>
  );
}
