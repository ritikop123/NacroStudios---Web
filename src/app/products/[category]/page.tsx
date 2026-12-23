import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { NextStep } from '@/components/NextStep';
import { categories } from '@/content/products';

type Props = { params: Promise<{ category: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => categories.map(({ id }) => ({ category: id }));

const find = async (params: Props['params']) => {
  const { category } = await params;
  return categories.find(({ id }) => id === category) ?? notFound();
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { title, intro } = await find(params);
  return { title, description: intro };
}

export default async function CategoryPage({ params }: Props) {
  const { id, title, intro, image, buy, products } = await find(params);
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
          <Image src={image} alt="" priority sizes="420px" />
        </div>
      </section>

      <section className="listings" data-category={id} aria-label={`All ${title.toLowerCase()}`}>
        <ul className="wrap shelf">
          {products.map((product, i) => (
            <li className="product" key={product.id}>
              <Image src={product.image} alt={product.alt} priority={i === 0} sizes="(max-width: 700px) 92vw, 30vw" />
              <div>
                <div className="name"><h2>{product.name}</h2><strong>{product.price}</strong></div>
                <p>{product.text}</p>
                <ul>
                  {product.points.map((point) => <li key={point}>{point}</li>)}
                </ul>
                <p className="works">Works on {product.works}</p>
                <div className="buy">
                  {/* Buying starts with an account. The checkout goes here once there is one. */}
                  <Link className="button" href="/register" aria-label={`${buy}: ${product.name}`}>{buy}</Link>
                  <Link className="button quiet" href={`/products/${id}/${product.id}`} aria-label={`Explore ${product.name}`}>Explore</Link>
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
