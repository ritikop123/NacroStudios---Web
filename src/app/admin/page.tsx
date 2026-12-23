import Link from 'next/link';
import { OrderTable } from '@/components/admin/OrderTable';
import { When } from '@/components/admin/When';
import { type Activity, activity, orders, totals } from '@/lib/admin';
import { money } from '@/lib/money';
import { requireAdmin } from '@/lib/session';

const did: Record<string, (name: string) => string> = {
  'admin.product.added': (name) => `added ${name}`,
  'admin.product.saved': (name) => `changed ${name}`,
  'admin.product.deleted': (name) => `deleted ${name}`,
  'admin.user.promoted': (name) => `made ${name} an admin`,
  'admin.user.demoted': (name) => `removed ${name} as an admin`,
};
const sentence = ({ action, name, by }: Activity) => `${by ?? 'A deleted account'} ${did[action]?.(name ?? 'something') ?? action}`;

export default async function Overview() {
  await requireAdmin();
  const [sums, latest, changes] = await Promise.all([totals(), orders(), activity()]);
  const tiles: [label: string, value: string, href: string][] = [
    ['Paid orders', String(sums.orders), '/admin/orders?status=paid'],
    ['Money from paid orders', money(sums.cents), '/admin/orders?status=paid'],
    ['Registered users', String(sums.users), '/admin/users'],
    ['Signed in now', String(sums.online), '/admin/users?show=online'],
    ['Products in the shop', String(sums.products), '/admin/products'],
  ];
  return (
    <>
      <h1>Overview</h1>
      <ul className="tiles">
        {tiles.map(([label, value, href]) => <li key={label}><Link href={href}><span>{label}</span><strong>{value}</strong></Link></li>)}
      </ul>
      <section>
        <div className="heading"><h2>Latest orders</h2>{latest.length > 0 && <Link href="/admin/orders">See all orders</Link>}</div>
        {latest.length ? <OrderTable rows={latest.slice(0, 5)} /> : <p className="empty">No orders yet. They show up here as soon as someone buys something.</p>}
      </section>
      <section>
        <div className="heading"><h2>Changes by admins</h2></div>
        {changes.length ? <ul className="changes">{changes.map((change) => <li key={change.id}>{sentence(change)}<When at={change.at} /></li>)}</ul> : <p className="empty">Nothing has been changed yet.</p>}
      </section>
    </>
  );
}
