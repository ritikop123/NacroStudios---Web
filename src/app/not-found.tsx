import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <section className="missing">
      <h1>Nothing built here yet</h1>
      <p>This page doesn’t exist, or it isn’t open yet.</p>
      <Link className="button" href="/">Back to the home page</Link>
    </section>
  );
}
