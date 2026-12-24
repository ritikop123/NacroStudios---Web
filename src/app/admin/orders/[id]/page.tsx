import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { statusNames } from '@/components/admin/OrderTable';
import { When } from '@/components/admin/When';
import { order, rowId } from '@/lib/admin';
import { money } from '@/lib/money';
import { requireAdmin } from '@/lib/session';

type Props = { params: Promise<{ id: string }> };

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: `Order ${(await params).id}` });

export default async function Order({ params }: Props) {
  await requireAdmin();
  const id = rowId((await params).id);
  const found = (id && await order(id)) || notFound();
  return (
    <>
      <Link className="back" href="/admin/orders">All orders</Link>
      <h1>Order #{found.id}</h1>
      <dl className="about">
        <div><dt>Status</dt><dd><span className="tag" data-tone={found.status}>{statusNames[found.status]}</span></dd></div>
        <div><dt>Customer</dt><dd><Link href={`/admin/users?search=${encodeURIComponent(found.email)}`}>{found.username}</Link><small>{found.email}</small></dd></div>
        <div><dt>Ordered</dt><dd><When at={found.at} /></dd></div>
        {found.paidAt && <div><dt>Paid</dt><dd><When at={found.paidAt} /></dd></div>}
        {found.provider && <div><dt>Paid with</dt><dd>{found.provider}<small>{found.reference}</small></dd></div>}
      </dl>
      <table className="rows">
        <thead><tr><th scope="col">Product</th><th scope="col" className="number">Price</th></tr></thead>
        <tbody>
          {found.lines.map((line, i) => <tr key={i}><th scope="row"><Link href={`/products/${line.category}/${line.slug}`}>{line.name}</Link></th><td data-label="Price" className="number">{money(line.cents, found.currency)}</td></tr>)}
        </tbody>
        <tfoot><tr><th scope="row">Total</th><td data-label="Total" className="number">{money(found.cents, found.currency)}</td></tr></tfoot>
      </table>
    </>
  );
}
