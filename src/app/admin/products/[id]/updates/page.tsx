import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ReleaseForm, ReleaseRow } from '@/components/admin/Releases';
import { product, rowId } from '@/lib/admin';
import { adminReleases } from '@/lib/releases';
import { requireAdmin } from '@/lib/session';

export const metadata: Metadata = { title: 'Files and updates' };

export default async function Updates({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = rowId((await params).id);
  const [found, releases] = id ? await Promise.all([product(id), adminReleases(id)]) : notFound();
  if (!found) notFound();
  return (
    <>
      <Link className="back" href={`/admin/products/${found.id}`}>Edit {found.name}</Link>
      <h1>{found.name}: files and updates</h1>
      {/* A new form after each version, so nothing of the last one stays in it. */}
      <ReleaseForm key={releases[0]?.id ?? 'first'} product={found.id} latest={releases[0]?.version} free={found.cents === 0} />
      <section>
        <h2>Versions</h2>
        {releases.length
          ? <ul className="releases">{releases.map((release, i) => <ReleaseRow key={release.id} release={release} latest={i === 0} />)}</ul>
          : <p className="empty">No file yet. Customers who get this product have nothing to download until you add one.</p>}
      </section>
    </>
  );
}
