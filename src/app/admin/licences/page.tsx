import type { Metadata } from 'next';
import Link from 'next/link';
import { Filters, Pager } from '@/components/admin/Filters';
import { GrantLicence, LicenceStatusSwitch } from '@/components/admin/Licences';
import { When } from '@/components/admin/When';
import { licenceProducts, licences, PAGE, pageNumber, type Search, word } from '@/lib/admin';
import { requireAdmin } from '@/lib/session';

export const metadata: Metadata = { title: 'Licences' };

const views = [
  { label: 'All' },
  { label: 'Flagged', value: 'flagged' },
  { label: 'Active', value: 'active' },
  { label: 'Paused', value: 'suspended' },
  { label: 'Revoked', value: 'revoked' },
];
const tone: Record<string, string> = { active: 'paid', suspended: 'pending', revoked: 'cancelled' };

export default async function Licences({ searchParams }: { searchParams: Search }) {
  await requireAdmin();
  const asked = await searchParams;
  const words = { status: views.find(({ value }) => value && value === asked.status)?.value, search: word(asked.search) };
  const page = pageNumber(asked.page);
  const [rows, products] = await Promise.all([licences({ ...words, page }), licenceProducts()]);

  return (
    <>
      <h1>Licences</h1>
      <section className="panel">
        <h2>Grant a licence</h2>
        <p>Gives a registered customer a licence by hand, with no order behind it — for support or testing. Paid orders get theirs automatically.</p>
        <GrantLicence products={products} />
      </section>

      <Filters path="/admin/licences" words={words} search="Key, username or email" groups={[{ name: 'status', label: 'Which licences', choices: views }]} />
      {rows.length ? (
        <table className="rows">
          <thead>
            <tr>
              <th scope="col">Licence</th>
              <th scope="col">Customer</th>
              <th scope="col">Servers &amp; 24h checks</th>
              <th scope="col">Created</th>
              <th scope="col">Status &amp; abuse flags</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, PAGE).map((licence) => {
              const hasFlags = Array.isArray(licence.flags) && licence.flags.length > 0;
              return (
                <tr key={licence.id}>
                  <th scope="row">
                    <code>{licence.key}</code>
                    <small><Link href={`/products/${licence.category}/${licence.slug}`}>{licence.product}</Link>{licence.byHand ? ' · by hand' : ''}</small>
                  </th>
                  <td data-label="Customer">{licence.username}<small>{licence.email}</small></td>
                  <td data-label="Servers">
                    {licence.servers} / {licence.serverLimit}
                    <small>{licence.checks24h} checks · {licence.distinctIps24h} IPs (24h)</small>
                  </td>
                  <td data-label="Created"><When at={licence.created} /></td>
                  <td data-label="Status">
                    <div className="status-badges">
                      <span className="tag" data-tone={tone[licence.status]}>{views.find((v) => v.value === licence.status)?.label}</span>
                      {hasFlags && (
                        <span className="tag" data-tone="danger">
                          {licence.autoPaused ? 'Auto-paused' : 'Flagged'}
                        </span>
                      )}
                    </div>
                    {hasFlags && (
                      <ul className="abuse-flags">
                        {licence.flags.map((flag) => (
                          <li key={flag.kind}>{flag.summary}</li>
                        ))}
                      </ul>
                    )}
                    <LicenceStatusSwitch id={licence.id} status={licence.status} hasFlags={hasFlags} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : <p className="empty">No licences match this.</p>}
      <Pager path="/admin/licences" words={words} page={page} more={rows.length > PAGE} />
    </>
  );
}
