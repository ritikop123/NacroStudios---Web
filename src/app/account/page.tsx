import type { Metadata } from 'next';
import Link from 'next/link';
import { logout } from '@/app/actions';
import { area } from '@/content/account';
import { query } from '@/lib/db';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'My account', robots: { index: false } };

const day = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' });
const money = (cents: number, currency: string) => new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100);

export default async function Account() {
  const user = await requireUser();
  const [bought, [{ created_at: since }]] = await Promise.all([
    query<{ id: string; name: string; price_cents: number; currency: string; paid_at: Date }>(
      `select order_items.id, name, price_cents, currency, paid_at from order_items join orders on orders.id = order_id
       where user_id = $1 and status = 'paid' order by paid_at desc, order_items.id`, [user.id]),
    query<{ created_at: Date }>('select created_at from users where id = $1', [user.id]),
  ]);

  return (
    <section className="area">
      <div className="wrap">
        <h1>{area.hello(user.username)}</h1>
        <p>{area.text}</p>
        <div className="area-parts">
          <section aria-labelledby="bought">
            <h2 id="bought">{area.bought}</h2>
            {bought.length ? (
              <ul className="area-list">
                {bought.map((item) => (
                  <li key={item.id}><strong>{item.name}</strong><span>{day.format(item.paid_at)}</span><span>{money(item.price_cents, item.currency)}</span></li>
                ))}
              </ul>
            ) : (
              <>
                <p>{area.empty}</p>
                <Link className="button" href="/products">{area.shop}</Link>
              </>
            )}
          </section>
          <section aria-labelledby="details">
            <h2 id="details">{area.details}</h2>
            <dl className="area-list">
              <div><dt>{area.name}</dt><dd>{user.username}</dd></div>
              <div><dt>{area.email}</dt><dd>{user.email}</dd></div>
              <div><dt>{area.since}</dt><dd>{day.format(since)}</dd></div>
            </dl>
            <form action={logout}><button className="button quiet" type="submit">{area.logout}</button></form>
          </section>
        </div>
      </div>
    </section>
  );
}
