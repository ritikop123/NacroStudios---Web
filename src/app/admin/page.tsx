import Link from 'next/link';
import { OrderTable } from '@/components/admin/OrderTable';
import { When } from '@/components/admin/When';
import { type Activity, activity, orders, totals } from '@/lib/admin';
import { money } from '@/lib/money';
import { requireAdmin } from '@/lib/session';

const licenceStatus: Record<string, string> = { active: 'reactivated a licence', suspended: 'paused a licence', revoked: 'revoked a licence' };
const did: Record<string, (c: Activity) => string> = {
  'admin.product.added': (c) => `added ${c.name ?? 'something'}`,
  'admin.product.saved': (c) => `changed ${c.name ?? 'something'}`,
  'admin.product.deleted': (c) => `deleted ${c.name ?? 'something'}`,
  'admin.release.added': (c) => `published ${c.name ?? 'a new version'}`,
  'admin.release.deleted': (c) => `deleted ${c.name ?? 'a version'}`,
  'admin.user.promoted': (c) => `made ${c.name ?? 'someone'} an admin`,
  'admin.user.demoted': (c) => `removed ${c.name ?? 'someone'} as an admin`,
  'admin.order.paid': (c) => `marked ${c.name ?? 'an order'} as paid`,
  'admin.licence.granted': (c) => `granted a licence to ${c.name ?? 'a customer'}`,
  'admin.licence.status': (c) => licenceStatus[c.status ?? ''] ?? 'changed a licence',
};
const sentence = (change: Activity) => `${change.by ?? 'A deleted account'} ${did[change.action]?.(change) ?? change.action}`;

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
