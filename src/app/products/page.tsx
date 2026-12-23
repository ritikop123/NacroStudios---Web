import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { categories, type Product } from '@/content/products';

export const metadata: Metadata = { title: 'Products', description: 'Minecraft plugins and complete server setups from NacroStudios.' };

function Item({ product, sizes }: { product: Product; sizes: string }) {
  return (
    <li className="product">
      <Image src={product.image} alt={product.alt} sizes={sizes} />
      <div>
        <h3>{product.name}</h3>
        <p>{product.text}</p>
        <ul>
          {product.points.map((point) => <li key={point}>{point}</li>)}
        </ul>
        {product.price && <p className="price">{product.price}</p>}
      </div>
    </li>
  );
}

export default function Products() {
  return (
    <>
      <section className="catalogue">
        <div className="wrap">
          <h1>Products</h1>
          <p>Add a plugin to your server, or start with a whole new one.</p>
          <nav className="doors" aria-label="Categories">
            {categories.map(({ id, title, short, image }) => (
              <a className="door" key={id} href={`#${id}`}>
                <div>
                  <h2>{title}</h2>
                  <p>{short}</p>
                </div>
                <Image src={image} alt="" priority sizes="(max-width: 700px) 45vw, 23vw" />
              </a>
            ))}
          </nav>
        </div>
      </section>

      {categories.map(({ id, title, intro, example, products }) => (
        <section className="catalogue-section" id={id} key={id}>
          <div className="wrap">
            <h2>{title}</h2>
            <p className="intro">{intro}</p>
            {example && <p className="intro example">{example}</p>}
            <ul className={id === 'plugins' ? 'shelf' : 'showcase'}>
              {products.map((product) => (
                <Item key={product.id} product={product} sizes={id === 'plugins' ? '(max-width: 700px) 92vw, (max-width: 900px) 46vw, 30vw' : '(max-width: 900px) 92vw, 54vw'} />
              ))}
            </ul>
          </div>
        </section>
      ))}

      <section className="band copper next-step">
        <div className="wrap">
          <div>
            <h2>Everything you buy, in one place</h2>
            <p>Your purchases, licences and server addresses are kept in your client area.</p>
          </div>
          <Link className="button" href="/register">Create account</Link>
        </div>
      </section>
    </>
  );
}
