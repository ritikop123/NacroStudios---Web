import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CoinPicker } from '@/components/CoinPicker';
import { PayBox, SayPaid, Watch } from '@/components/PayBox';
import { coinOf, coins } from '@/content/coins';
import { rowId } from '@/lib/admin';
import { price } from '@/lib/money';
import { billOf, type Stage } from '@/lib/payments';
import { requireUser } from '@/lib/session';

type Props = { params: Promise<{ id: string }> };

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: `Order #${(await params).id}`, robots: { index: false } });

const words: Record<Stage, { title: string; text: string }> = {
  waiting: { title: 'Pay for your order', text: 'Send the amount below, then paste your transaction ID. This page changes by itself when your payment is confirmed.' },
  seen: { title: 'Your payment is on its way', text: 'We can see it. It only needs to be confirmed by the network now, so you don’t have to do anything. You can close this page.' },
  late: { title: 'The time to pay ran out', text: 'If you already sent the money, paste your transaction ID below: we keep looking for it for a day. If you didn’t, choose a coin again to get a new amount.' },
  look: { title: 'We’re checking your payment', text: 'Your payment arrived, but too late or in a way we have to look at ourselves. We’ll update this order, so you don’t have to send anything again.' },
  paid: { title: 'Paid, thank you!', text: 'Your order is in your client area, where you can download it.' },
  cancelled: { title: 'This order is closed', text: 'It was not paid in time. You can start again whenever you like.' },
  refunded: { title: 'This order was refunded', text: 'You got your money back for this order.' },
};

export default async function OrderPage({ params }: Props) {
  const user = await requireUser();
  const id = rowId((await params).id);
  const bill = (id && await billOf(user.id, id)) || notFound();
  const { stage, payment, transfer } = bill;
  const coin = payment && coinOf(payment.coin);
  const open = stage === 'waiting' || stage === 'late';
  const sent = transfer && coinOf(transfer.coin);

  return (
    <section className="area">
      <div className="wrap">
        <h1>{stage === 'paid' && bill.cents === 0 ? 'It’s yours!' : words[stage].title}</h1>
        <p role="status">{words[stage].text}</p>
        {(open || stage === 'seen' || stage === 'look') && <Watch order={bill.id} stage={stage} />}
        <div className="area-parts pay-parts">
          <section>
            {stage === 'waiting' && payment && coin && (
              // A new amount is a new box, so that nothing of the old one stays behind.
              <PayBox key={payment.units} coin={coin.id} address={payment.address} units={payment.units} until={payment.expiresAt.getTime()} />
            )}
            {open && <SayPaid order={bill.id} claimed={payment?.claimed ?? null} />}
            {stage === 'late' && coins.length > 0 && <CoinPicker order={bill.id} now={payment?.coin} label="Get a new amount" />}
            {stage === 'seen' && sent && <p>A {sent.name} payment usually needs {sent.wait}.</p>}
            {stage === 'paid' && <Link className="button" href="/client-area">Open my client area</Link>}
            {stage === 'cancelled' && bill.items[0] && <Link className="button" href={`/checkout/${bill.items[0].category}/${bill.items[0].slug}`}>Start again</Link>}
            {(stage === 'look' || stage === 'refunded') && <Link className="button quiet" href="/client-area">Open my client area</Link>}
            {transfer && sent && <p><a href={sent.explorer + transfer.txid} target="_blank" rel="noreferrer">See the transaction</a></p>}
            {stage === 'waiting' && coins.length > 1 && (
              <details className="change">
                <summary>Pay with another coin</summary>
                <CoinPicker order={bill.id} now={payment?.coin} label="Switch coin" />
              </details>
            )}
          </section>
          <section aria-labelledby="order">
            <h2 id="order">Order #{bill.id}</h2>
            <dl className="area-list">
              {bill.items.map((item, i) => <div key={i}><dt>Product</dt><dd>{item.name}</dd></div>)}
              <div><dt>Total</dt><dd><strong>{price(bill.cents, bill.currency)}</strong></dd></div>
              {coin && stage === 'waiting' && <div><dt>Arrives in</dt><dd>{coin.wait}</dd></div>}
            </dl>
          </section>
        </div>
      </div>
    </section>
  );
}
