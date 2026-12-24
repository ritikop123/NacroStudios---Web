import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { CoinPicker } from '@/components/CoinPicker';
import { FreeButton } from '@/components/FreeButton';
import { Photo } from '@/components/Photo';
import { checkout, coins } from '@/content/coins';
import { money } from '@/lib/money';
import { getUser } from '@/lib/session';
import { productAt } from '@/lib/shop';

export const metadata: Metadata = { title: checkout.title, robots: { index: false } };

export default async function Checkout({ params }: { params: Promise<{ category: string; product: string }> }) {
  const { category, product: slug } = await params;
  const [user, product] = await Promise.all([getUser(), productAt(category, slug)]);
  if (!product || (product.status !== 'published' && user?.role !== 'admin')) notFound();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/checkout/${category}/${slug}`)}`);

  return (
    <section className="area">
      <div className="wrap">
        <Link className="back" href={`/products/${category}/${slug}`}>Back to {product.name}</Link>
        <h1>{checkout.title}</h1>
        <div className="area-parts pay-parts">
          <section>
            {product.cents === 0 ? <FreeButton product={product.id} />
              : coins.length ? <><CoinPicker product={product.id} label={checkout.pay} /><p className="pay-note">{checkout.note}</p></>
              : <p>{checkout.none}</p>}
          </section>
          <section aria-label="Your order" className="pay-order">
            {product.image && <Photo image={product.image} alt={product.alt} sizes="280px" />}
            <h2>{product.name}</h2>
            <p>{product.summary}</p>
            <dl className="area-list"><div><dt>Total</dt><dd><strong>{money(product.cents, product.currency)}</strong></dd></div></dl>
          </section>
        </div>
      </div>
    </section>
  );
}
