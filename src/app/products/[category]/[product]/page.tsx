import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { Blocks } from '@/components/Blocks';
import { Showcase } from '@/components/Showcase';
import { NextStep } from '@/components/NextStep';
import { Photo } from '@/components/Photo';
import type { Photo as Source } from '@/content/blocks';
import { categories } from '@/content/products';
import { money } from '@/lib/money';
import { getUser } from '@/lib/session';
import { listed, productAt } from '@/lib/shop';

// Products change in the dashboard, so every visit asks the database.
export const dynamic = 'force-dynamic';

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
  const others = (await listed(category.id)).filter(({ id }) => id !== product.id);
  const about: [string, string][] = [...(product.works ? [['Works on', product.works] as [string, string]] : []), ...facts];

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
            <strong>{money(product.cents, product.currency)}</strong>
            <Link className="button" href={`/checkout/${category.id}/${product.slug}`} prefetch={false}>{category.buy}</Link>
            <dl>
              {about.map(([name, value], i) => <div key={i}><dt>{name}</dt><dd>{value}</dd></div>)}
            </dl>
          </aside>
          <article className="blocks">
            <Showcase name={product.name} shots={gallery} video={video} poster={poster} />
            <Blocks blocks={blocks} poster={poster} />
          </article>
          {others.length > 0 && <nav className="others" aria-label={`Other ${category.title.toLowerCase()}`}>
            <h2>Other {category.title.toLowerCase()}</h2>
            {others.map((other) => (
              <Link key={other.id} href={`/products/${category.id}/${other.slug}`}>
                {other.image && <Photo image={other.image} alt="" sizes="140px" />}
                <span><b>{other.name}</b>{other.summary}</span>
                <strong>{money(other.cents, other.currency)}</strong>
              </Link>
            ))}
          </nav>}
        </div>
      </section>
      <NextStep />
    </>
  );
}
