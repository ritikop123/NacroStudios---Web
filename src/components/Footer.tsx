import Link from 'next/link';
import { products } from '@/content/site';
import { Logo } from './Logo';

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <div>
          <Logo />
          <p>Server setups, plugins and maps for Minecraft server owners.</p>
        </div>
        <nav aria-label="Products">
          <h2>Products</h2>
          {products.map((product) => (
            <Link key={product.id} href={`/#${product.id}`}>{product.name}</Link>
          ))}
        </nav>
        <nav aria-label="Client area">
          <h2>Client area</h2>
          <Link href="/login" prefetch={false}>Log in</Link>
          <Link href="/register" prefetch={false}>Create account</Link>
          <Link href="/#client-area">Managing licences</Link>
        </nav>
        <nav aria-label="Help">
          <h2>Help</h2>
          <Link href="/#how-it-works">How it works</Link>
          <Link href="/#questions">Questions</Link>
        </nav>
        <p className="legal">
          © {new Date().getFullYear()} NacroStudios. Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.
        </p>
      </div>
    </footer>
  );
}
