import type { Metadata } from 'next';
import Link from 'next/link';
import { area } from '@/content/account';
import { LicenceServers, type ServerView } from '@/components/LicenceServers';
import { query } from '@/lib/db';
import { licencesOf } from '@/lib/licence';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: area.title, robots: { index: false } };

const t = area.licences;
const day = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' });
const money = (cents: number, currency: string) => new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100);

export default async function ClientArea() {
  const user = await requireUser();
  const [bought, waiting, licences] = await Promise.all([
    query<{ id: string; name: string; price_cents: number; currency: string; paid_at: Date }>(
      `select order_items.id, name, price_cents, currency, paid_at from order_items join orders on orders.id = order_id
       where user_id = $1 and status = 'paid' order by paid_at desc, order_items.id`, [user.id]),
    query<{ id: string; name: string; cents: number; currency: string }>(
      `select orders.id::text, name, total_cents as cents, currency from order_items join orders on orders.id = order_id
       where user_id = $1 and status = 'pending' order by orders.id desc limit 5`, [user.id]),
    licencesOf(user.id),
  ]);

  return (
    <section className="area">
      <div className="wrap">
        <h1>{area.title}</h1>
        <p>{area.text}</p>
        <div className="area-parts">
          <section aria-labelledby="licences">
            <h2 id="licences">{t.title}</h2>
            {licences.length ? (
              <ul className="licence-list">
                {licences.map((licence) => (
                  <li key={licence.id} className="licence">
                    <div className="licence-head">
                      <h3>
                        <Link href={`/products/${licence.category}/${licence.slug}`}>{licence.product}</Link>
                      </h3>
                      <span className="tag" data-tone={licence.status === 'active' ? 'paid' : 'cancelled'}>{t.status[licence.status]}</span>
                    </div>

                    <dl className="licence-key">
                      <dt>{t.key}</dt>
                      <dd><code>{licence.key}</code></dd>
                    </dl>
                    <p className="licence-note">{t.keyNote}</p>

                    <div className="licence-download">
                      <strong>{t.download}: </strong>
                      {licence.download ? <span>v{licence.download.version}</span> : <span className="muted">{t.noDownload}</span>}
                    </div>

                    {licence.status === 'suspended' && <p className="licence-warn">{t.suspendedNote}</p>}
                    {licence.status === 'revoked' && <p className="licence-warn">{t.revokedNote}</p>}

                    {licence.status === 'active' && (
                      <div className="licence-servers">
                        <h4>{t.servers}</h4>
                        <p className="server-help">{t.serversNote(licence.serverLimit)}</p>
                        <LicenceServers licenceId={licence.id} limit={licence.serverLimit} servers={licence.servers as unknown as ServerView[]} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p>{t.empty}</p>
            )}
          </section>

          <section aria-labelledby="bought">
            {waiting.length > 0 && (
              <>
                <h2>{area.waiting}</h2>
                <ul className="area-list">
                  {waiting.map((order) => (
                    <li key={order.id}><strong>{order.name}</strong><span>{money(order.cents, order.currency)}</span><Link href={`/orders/${order.id}`}>{area.open}</Link></li>
                  ))}
                </ul>
              </>
            )}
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
        </div>
      </div>
    </section>
  );
}
