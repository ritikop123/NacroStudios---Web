import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { CoinPicker } from '@/components/CoinPicker';
import { checkout, coins } from '@/content/coins';
import { price } from '@/lib/money';
import { EXTRA_SLOT_CENTS, slotStatusForLicence } from '@/lib/licence';
import { getUser } from '@/lib/session';

export const metadata: Metadata = { title: checkout.slotTitle, robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function SlotCheckout({ params }: { params: Promise<{ licence: string }> }) {
  const { licence } = await params;
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/checkout/slot/${licence}`)}`);

  const slot = await slotStatusForLicence(user.id, licence);
  if (!slot) notFound();
  // Already at the most servers: send them back to the product, which shows why.
  if (!slot.canAdd) redirect(`/products/${slot.category}/${slot.slug}`);

  return (
    <section className="area">
      <div className="wrap">
        <Link className="back" href={`/products/${slot.category}/${slot.slug}`}>Back to {slot.product}</Link>
        <h1>{checkout.slotTitle}</h1>
        <div className="area-parts pay-parts">
          <section>
            {coins.length
              ? <><CoinPicker slot={slot.licenceId} label={checkout.slotPay} /><p className="pay-note">{checkout.note}</p></>
              : <p>{checkout.none}</p>}
          </section>
          <section aria-label="Your order" className="pay-order">
            <h2>{checkout.slotItem}</h2>
            <p>{checkout.slotAbout(slot.product, slot.serverLimit + 1)}</p>
            <dl className="area-list"><div><dt>Total</dt><dd><strong>{price(EXTRA_SLOT_CENTS, 'USD')}</strong></dd></div></dl>
          </section>
        </div>
      </div>
    </section>
  );
}
