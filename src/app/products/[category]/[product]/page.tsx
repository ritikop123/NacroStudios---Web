import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { Blocks } from '@/components/Blocks';
import { Showcase } from '@/components/Showcase';
import { Download } from '@/components/Download';
import { Updates } from '@/components/Updates';
import { NextStep } from '@/components/NextStep';
import { Photo } from '@/components/Photo';
import type { Photo as Source } from '@/content/blocks';
import { updates } from '@/content/files';
import { categories, freeLabel } from '@/content/products';
import { price } from '@/lib/money';
import { EXTRA_SLOT_CENTS, MAX_SERVERS, slotStatusForProduct } from '@/lib/licence';
import { mayDownload, releasesOf } from '@/lib/releases';
import { getUser } from '@/lib/session';
import { listed, productAt } from '@/lib/shop';

// Products change in the dashboard, so every visit asks the database.
export const dynamic = 'force-dynamic';

const day = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });

type Props = { params: Promise<{ category: string; product: string }> };

const load = cache(async (categoryId: string, slug: string) => {
  const category = categories.find(({ id }) => id === categoryId);
  const product = category && await productAt(categoryId, slug);
  if (!product) return;
  // Only admins see a page that is not in the shop.
  return product.status === 'published' || (await getUser())?.role === 'admin' ? { category, product } : undefined;
});
const find = async (params: Props['params']) => {
  const { category, product } = await params;
  return await load(category, product) ?? notFound();
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { product } = await find(params);
  return { title: product.name, description: product.summary };
}

export default async function ProductPage({ params }: Props) {
  const { category, product } = await find(params);
  const { blocks, facts, gallery, video } = product;
  const poster = gallery[0]?.image ?? (blocks.find((block) => block.type === 'picture')?.attrs as Source | undefined) ?? product.image;
  const [all, releases, user] = await Promise.all([listed(category.id), releasesOf(product.id), getUser()]);
  const others = all.filter(({ id }) => id !== product.id);
  const latest = releases.at(0);
  const canDownload = Boolean(latest && user && await mayDownload(user, product.id));
  // The account's licence for this plugin, when they own one — lets an owner add servers instead of buying again.
  const owned = user ? await slotStatusForProduct(user.id, product.id) : null;
  const free = product.cents === 0;
  const about: [string, string][] = [
    ...(product.works ? [['Works on', product.works] as [string, string]] : []),
    // The real version wins over one typed by hand.
    ...(latest ? [['Version', latest.version], ['Updated', day.format(latest.at)]] as [string, string][] : []),
    ...facts.filter(([name]) => !latest || !['version', 'updated'].includes(name.trim().toLowerCase())),
  ];

  return (
    <>
      <section className="category explore-top">
        <div className="wrap">
          <div>
            <Link className="back" href={`/products/${category.id}`}>All {category.title.toLowerCase()}</Link>
            <h1>{product.name}</h1>
            <p>{product.summary}</p>
            {product.status !== 'published' && <p className="not-live">Only admins can see this page. The product is not in the shop.</p>}
          </div>
          {product.image && <Photo image={product.image} alt={product.alt} priority sizes="(max-width: 700px) 70vw, 420px" />}
        </div>
      </section>

      <section className="listings explore" data-category={category.id}>
        <div className="wrap">
          <aside className="deal" aria-label={`Buy ${product.name}`}>
            <strong>{price(product.cents, product.currency)}</strong>
            {canDownload && latest && <Download release={latest.id} label={`${updates.download} ${latest.version}`} />}
            {owned
              ? owned.canAdd
                ? <Link className="button quiet" href={`/checkout/slot/${owned.licenceId}`} prefetch={false}>Add a server — {price(EXTRA_SLOT_CENTS, 'USD')}</Link>
                : <p className="deal-note">Your licence has the most servers ({MAX_SERVERS}).</p>
              : !canDownload && <Link className="button" href={`/checkout/${category.id}/${product.slug}`} prefetch={false}>{free ? freeLabel : category.buy}</Link>}
            <dl>
              {about.map(([name, value], i) => <div key={i}><dt>{name}</dt><dd>{value}</dd></div>)}
            </dl>
          </aside>
          <article className="blocks">
            <Showcase name={product.name} shots={gallery} video={video} poster={poster} />
            <Blocks blocks={blocks} poster={poster} />
            <Updates releases={releases} />
          </article>
          {others.length > 0 && <nav className="others" aria-label={`Other ${category.title.toLowerCase()}`}>
            <h2>Other {category.title.toLowerCase()}</h2>
            {others.map((other) => (
              <Link key={other.id} href={`/products/${category.id}/${other.slug}`}>
                {other.image && <Photo image={other.image} alt="" sizes="140px" />}
                <span><b>{other.name}</b>{other.summary}</span>
                <strong>{price(other.cents, other.currency)}</strong>
              </Link>
            ))}
          </nav>}
        </div>
      </section>
      <NextStep />
    </>
  );
}
