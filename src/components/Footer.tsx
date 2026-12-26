import Link from 'next/link';
import { categories } from '@/content/products';
import { chapters } from '@/content/site';
import { tools } from '@/content/tools';
import { Logo } from './Logo';

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <div>
          <Logo />
          <p>Setups, plugins, menus and optimizations for Minecraft servers.</p>
        </div>
        <nav aria-label="Products">
          <h2>Products</h2>
          {chapters.slice(1).map((chapter) => (
            <Link key={chapter.id} href={categories.some(({ id }) => id === chapter.id) ? `/products/${chapter.id}` : `/#${chapter.id}`}>{chapter.title}</Link>
          ))}
        </nav>
        <nav aria-label="Tools">
          <h2>Tools</h2>
          {tools.map(({ href, title }) => <Link key={href} href={href}>{title}</Link>)}
        </nav>
        <nav aria-label="Client area">
          <h2>Client area</h2>
          <Link href="/login">Log in</Link>
          <Link href="/register">Create account</Link>
        </nav>
        <nav aria-label="Help">
          <h2>Help</h2>
          <Link href="/#questions">Questions</Link>
          <Link href="/#how-it-works">How it works</Link>
        </nav>
        <p className="legal">
          © {new Date().getFullYear()} NacroStudios. Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.
        </p>
      </div>
    </footer>
  );
}
