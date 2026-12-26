'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore, useTransition } from 'react';
import { renderSVG } from 'uqr';
import { sayPaid } from '@/app/checkout/actions';
import { amountOf, coinOf, type PayProblem, payProblems } from '@/content/coins';
import type { Stage } from '@/lib/payments';

const EVERY = 10_000;

/** Asks where the order stands while the page is in view, and loads the page again when that changed. */
export function Watch({ order, stage }: { order: string; stage: Stage }) {
  const router = useRouter();
  useEffect(() => {
    let stopped = false;
    const ask = async () => {
      if (document.hidden) return;
      const now = await fetch(`/api/orders/${order}`, { method: 'POST' }).then((answer) => (answer.ok ? answer.json() : null), () => null) as { stage?: Stage } | null;
      if (!stopped && now?.stage && now.stage !== stage) router.refresh();
    };
    const timer = setInterval(ask, EVERY);
    document.addEventListener('visibilitychange', ask);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', ask);
    };
  }, [order, stage, router]);
  return null;
}

function Copy({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState<'copied' | 'failed'>();
  useEffect(() => {
    if (!state) return;
    const timer = setTimeout(() => setState(undefined), 2500);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <button type="button" className="button quiet" aria-label={label} onClick={() => navigator.clipboard.writeText(value).then(() => setState('copied'), () => setState('failed'))}>
      <span aria-live="polite">{state === 'copied' ? 'Copied' : state === 'failed' ? 'Select it' : 'Copy'}</span>
    </button>
  );
}

const everySecond = (tell: () => void) => {
  const timer = setInterval(tell, 1000);
  return () => clearInterval(timer);
};

function TimeLeft({ until }: { until: number }) {
  // The server's clock would be out of date by the time the page is there.
  const left = useSyncExternalStore(everySecond, () => Math.max(0, Math.ceil((until - Date.now()) / 1000)), () => null);
  return <strong className="time-left">{left === null ? '–:––' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</strong>;
}

/** What to send, where, and until when. */
export function PayBox({ coin: id, address, units, until }: { coin: string; address: string; units: string; until: number }) {
  const coin = coinOf(id)!;
  const amount = amountOf(units, coin);
  // Litecoin wallets fill in the amount from the code too. For the others many only understand the address.
  const code = id === 'ltc' ? `litecoin:${address}?amount=${amount}` : address;
  return (
    <div className="pay">
      <div className="pay-lines">
        <div>
          <h3>Send exactly</h3>
          <p className="pay-value"><b>{amount} {coin.symbol}</b><Copy value={amount} label="Copy the amount" /></p>
        </div>
        <div>
          <h3>To this {coin.network} address</h3>
          <p className="pay-value"><code>{address}</code><Copy value={address} label="Copy the address" /></p>
        </div>
        <p>Time left to send it: <TimeLeft until={until} /></p>
      </div>
      {/* Made by the library from our own address and amount. */}
      <div className="qr" role="img" aria-label={`QR code of the ${coin.name} address`} dangerouslySetInnerHTML={{ __html: renderSVG(code, { border: 2 }) }} />
      <ul>
        <li>Send this exact amount. If your app takes its fee from it, add the fee on top.</li>
        <li data-care={id === 'ltc' || undefined}>{coin.care}</li>
      </ul>
    </div>
  );
}

/**
 * The last step of paying. The exact amount is found without it too, but wallets and exchanges often take a fee nobody
 * told the customer about, and then the transaction ID is what ties the money to the order.
 */
export function SayPaid({ order, claimed }: { order: string; claimed: string | null }) {
  const [problem, setProblem] = useState<PayProblem>();
  const [busy, start] = useTransition();
  return (
    <section className="sent" aria-labelledby="sent">
      <h3 id="sent">After sending, paste your transaction ID</h3>
      <p>Your wallet or exchange shows it in the details of the payment, sometimes as TXID or hash. With it we find your payment even if a hidden fee made it a little smaller.</p>
      <form onSubmit={(event) => {
        event.preventDefault();
        const text = String(new FormData(event.currentTarget).get('txid') ?? '');
        start(async () => setProblem((await sayPaid(order, text).catch(() => ({ problem: 'failed' as const }))).problem));
      }}>
        <div className="field">
          <label htmlFor="txid">Transaction ID</label>
          <input id="txid" name="txid" type="text" autoComplete="off" spellCheck={false} defaultValue={claimed ?? ''} aria-invalid={Boolean(problem)} aria-describedby="txid-note" />
          <p className="field-error" id="txid-note" role="alert">{problem && payProblems[problem]}</p>
        </div>
        <button className="button" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Confirm my payment'}</button>
        {claimed && !problem && <p className="change-done" role="status">Got it. We’re looking for this transaction, and this page changes when it’s confirmed. If we can’t match it to your order, we’ll check it ourselves.</p>}
      </form>
    </section>
  );
}
