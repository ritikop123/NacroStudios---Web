import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Blocks, topicId } from '@/components/Blocks';
import { NextStep } from '@/components/NextStep';
import { categories } from '@/content/products';

type Props = { params: Promise<{ category: string; product: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => categories.flatMap(({ id, products }) => products.map((product) => ({ category: id, product: product.id })));

const find = async (params: Props['params']) => {
  const wanted = await params;
  const category = categories.find(({ id }) => id === wanted.category);
  const product = category?.products.find(({ id }) => id === wanted.product);
  return category && product ? { category, product } : notFound();
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { product } = await find(params);
  return { title: product.name, description: product.text };
}

export default async function ProductPage({ params }: Props) {
  const { category, product } = await find(params);
  const { blocks, facts } = product.explore;
  const topics = blocks.flatMap((block) => (block.type === 'heading' ? [block.text] : []));
  const poster = blocks.find((block) => block.type === 'picture')?.image ?? product.image;
  const others = category.products.filter(({ id }) => id !== product.id);

  return (
    <>
      <section className="category explore-top">
        <div className="wrap">
          <div>
            <Link className="back" href={`/products/${category.id}`}>All {category.title.toLowerCase()}</Link>
            <h1>{product.name}</h1>
            <p>{product.text}</p>
            <nav className="topics" aria-label="On this page">
              {topics.map((topic) => <a key={topic} href={`#${topicId(product.id, topic)}`}>{topic}</a>)}
            </nav>
          </div>
          <Image src={product.image} alt={product.alt} priority sizes="(max-width: 700px) 70vw, 420px" />
        </div>
      </section>

      <section className="listings explore" data-category={category.id}>
        <div className="wrap">
          <aside className="deal" aria-label={`Buy ${product.name}`}>
            <strong>{product.price}</strong>
            <Link className="button" href="/register">{category.buy}</Link>
            <dl>
              {[['Works on', product.works], ...facts].map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
            </dl>
          </aside>
          <article className="blocks">
            <Blocks blocks={blocks} product={product.id} poster={poster} />
          </article>
          <nav className="others" aria-label={`Other ${category.title.toLowerCase()}`}>
            <h2>Other {category.title.toLowerCase()}</h2>
            {others.map((other) => (
              <Link key={other.id} href={`/products/${category.id}/${other.id}`}>
                <Image src={other.image} alt="" sizes="140px" />
                <span><b>{other.name}</b>{other.text}</span>
                <strong>{other.price}</strong>
              </Link>
            ))}
          </nav>
        </div>
      </section>
      <NextStep />
    </>
  );
}
