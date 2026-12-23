import Link from 'next/link';
import type { OrderRow } from '@/lib/admin';
import { money } from '@/lib/money';
import { When } from './When';

export const statusNames = { pending: 'Not paid yet', paid: 'Paid', cancelled: 'Cancelled', refunded: 'Refunded' };

export function OrderTable({ rows }: { rows: OrderRow[] }) {
  return (
    <table className="rows">
      <thead><tr><th scope="col">Order</th><th scope="col">Bought</th><th scope="col">Customer</th><th scope="col">Status</th><th scope="col" className="number">Total</th></tr></thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <th scope="row"><Link href={`/admin/orders/${row.id}`}>#{row.id}</Link><small><When at={row.at} /></small></th>
            <td data-label="Bought">{row.items.join(', ')}</td>
            <td data-label="Customer">{row.username}<small>{row.email}</small></td>
            <td data-label="Status"><span className="tag" data-tone={row.status}>{statusNames[row.status]}</span></td>
            <td data-label="Total" className="number">{money(row.cents, row.currency)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
