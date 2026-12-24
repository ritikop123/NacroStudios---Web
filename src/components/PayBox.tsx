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
  // Bitcoin's and Litecoin's wallets fill in the amount from the code too. For the others many only understand the address.
  const code = id === 'btc' ? `bitcoin:${address}?amount=${amount}` : id === 'ltc' ? `litecoin:${address}?amount=${amount}` : address;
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
        <li>This exact amount has to arrive. If your exchange takes its fee from the amount, add the fee on top.</li>
        <li>{coin.care}</li>
      </ul>
    </div>
  );
}

/** For a customer who paid while nothing happens, such as after sending another amount. */
export function SayPaid({ order, claimed }: { order: string; claimed: string | null }) {
  const [problem, setProblem] = useState<PayProblem>();
  const [busy, start] = useTransition();
  return (
    <details className="change">
      <summary>I paid, but nothing happens</summary>
      <form onSubmit={(event) => {
        event.preventDefault();
        const text = String(new FormData(event.currentTarget).get('txid') ?? '');
        start(async () => setProblem((await sayPaid(order, text).catch(() => ({ problem: 'failed' as const }))).problem));
      }}>
        <p>Give it the time your coin needs first. Did you send a different amount, or is it taking much longer? Paste the transaction ID from your wallet or exchange and we’ll check it ourselves.</p>
        <div className="field">
          <label htmlFor="txid">Transaction ID</label>
          <input id="txid" name="txid" type="text" autoComplete="off" spellCheck={false} defaultValue={claimed ?? ''} aria-invalid={Boolean(problem)} aria-describedby="txid-note" />
          <p className="field-error" id="txid-note" role="alert">{problem && payProblems[problem]}</p>
        </div>
        <button className="button quiet" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send'}</button>
        {claimed && !problem && <p className="change-done" role="status">We have it. We’ll check this transaction and update your order.</p>}
      </form>
    </details>
  );
}
