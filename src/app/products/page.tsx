import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { NextStep } from '@/components/NextStep';
import { categories } from '@/content/products';

export const metadata: Metadata = { title: 'Products', description: 'Minecraft plugins and complete server setups from NacroStudios.' };

export default function Products() {
  return (
    <>
      <section className="catalogue">
        <div className="wrap">
          <h1>Products</h1>
          <p>Add a plugin to your server, or start with a whole new one.</p>
          <nav className="doors" aria-label="Categories">
            {categories.map(({ id, title, short, image }) => (
              <Link className="door" key={id} href={`/products/${id}`}>
                <div>
                  <h2>{title}</h2>
                  <p>{short}</p>
                  <span>See all {title.toLowerCase()}</span>
                </div>
                <Image src={image} alt="" priority sizes="(max-width: 700px) 45vw, 23vw" />
              </Link>
            ))}
          </nav>
        </div>
      </section>
      <NextStep />
    </>
  );
}
