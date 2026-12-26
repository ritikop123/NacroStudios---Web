import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { tools } from '@/content/tools';
import picture from '../../../public/pictures/products-converter.webp';

export const metadata: Metadata = { title: 'Tools', description: 'Free tools for Minecraft server owners from NacroStudios.' };

export default function Tools() {
  return (
    <section className="catalogue">
      <div className="wrap">
        <h1>Tools</h1>
        <p>Free tools for server owners. They run in your browser, so there is nothing to install.</p>
        <nav className="doors tools" aria-label="Tools">
          {tools.map(({ href, title, text, action }) => (
            <Link className="door" key={href} href={href}>
              <div>
                <h2>{title}</h2>
                <p>{text}</p>
                <span>{action}</span>
              </div>
              <Image src={picture} alt="" priority sizes="(max-width: 700px) 45vw, 34vw" />
            </Link>
          ))}
        </nav>
      </div>
    </section>
  );
}
