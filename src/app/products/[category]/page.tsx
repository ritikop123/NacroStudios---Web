import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { NextStep } from '@/components/NextStep';
import { Photo } from '@/components/Photo';
import { categories, freeLabel } from '@/content/products';
import { price } from '@/lib/money';
import { listed } from '@/lib/shop';

// Products change in the dashboard, so every visit asks the database.
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ category: string }> };

const find = async (params: Props['params']) => {
  const { category } = await params;
  return categories.find(({ id }) => id === category) ?? notFound();
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { title, intro } = await find(params);
  return { title, description: intro };
}

export default async function CategoryPage({ params }: Props) {
  const { id, title, intro, buy } = await find(params);
  const products = await listed(id);
  return (
    <>
      <section className="category">
        <div className="wrap">
          <div>
            <h1>{title}</h1>
            <p>{intro}</p>
            <nav className="switch" aria-label="Categories">
              {categories.map((other) => (
                <Link key={other.id} href={`/products/${other.id}`} aria-current={other.id === id ? 'page' : undefined}>{other.title}</Link>
              ))}
            </nav>
          </div>
        </div>
      </section>

      <section className="listings" data-category={id} aria-label={`All ${title.toLowerCase()}`}>
        {!products.length && <p className="wrap">Nothing here yet. New {title.toLowerCase()} are on the way.</p>}
        <ul className="wrap shelf">
          {products.map((product, i) => (
            <li className="product" key={product.id}>
              {product.image && <Photo image={product.image} alt={product.alt} priority={i === 0} sizes="(max-width: 700px) 92vw, 30vw" />}
              <div>
                <div className="name"><h2>{product.name}</h2><strong>{price(product.cents, product.currency)}</strong></div>
                <p>{product.summary}</p>
                <ul>
                  {product.points.map((point, i) => <li key={i}>{point}</li>)}
                </ul>
                {product.works && <p className="works">Works on {product.works}</p>}
                <div className="buy">
                  <Link className="button" href={`/checkout/${id}/${product.slug}`} prefetch={false} aria-label={`${product.cents ? buy : freeLabel}: ${product.name}`}>{product.cents ? buy : freeLabel}</Link>
                  <Link className="button quiet" href={`/products/${id}/${product.slug}`} aria-label={`Explore ${product.name}`}>Explore</Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <NextStep />
    </>
  );
}
