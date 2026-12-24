import Link from 'next/link';
import { Download } from '@/components/Download';
import { Version } from '@/components/Updates';
import { fileSize, updates } from '@/content/files';
import type { Owned } from '@/lib/releases';

/** The files an account may download, with a sign on those that got an update since. */
export function Downloads({ products }: { products: Owned[] }) {
  return (
    <section className="downloads" aria-labelledby="downloads">
      <h2 id="downloads">{updates.downloads}</h2>
      {products.length ? (
        <ul className="owned">
          {products.map(({ id, name, category, slug, releases, have }) => {
            const [latest, ...older] = releases;
            const at = releases.findIndex((release) => release.id === have);
            const missed = releases.slice(0, Math.max(at, 0));
            return (
              <li key={id}>
                <div className="owned-top">
                  <div>
                    <h3><Link href={`/products/${category}/${slug}`}>{name}</Link>{missed.length > 0 && <span className="tag" data-tone="update">{updates.ready}</span>}</h3>
                    <p>{!latest ? updates.soon : `${latest.version}, ${fileSize(latest.size)}. ${missed.length ? updates.have(releases[at].version) : at === 0 ? updates.current : ''}`}</p>
                  </div>
                  {latest && <Download release={latest.id} label={`${updates.download} ${latest.version}`} quiet={at === 0} />}
                </div>
                {latest && (
                  // Open by itself when there is something this customer has not seen.
                  <details className="change" open={missed.length > 0}>
                    <summary>{updates.fresh}</summary>
                    <div className="updates">{(missed.length ? missed : [latest]).map((release) => <Version key={release.id} release={release} latest={release === latest} />)}</div>
                  </details>
                )}
                {older.length > 0 && (
                  <details className="change">
                    <summary>{updates.older} ({older.length})</summary>
                    <div className="updates">{older.map((release) => <Version key={release.id} release={release}><Download release={release.id} label={`${updates.download} ${release.version}`} quiet /></Version>)}</div>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      ) : <p>{updates.empty}</p>}
    </section>
  );
}
