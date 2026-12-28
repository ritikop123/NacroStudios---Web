'use client';

import { unstable_rethrow } from 'next/navigation';
import { useState, useTransition } from 'react';
import { addServerSlot, buy, payWith } from '@/app/checkout/actions';
import { checkout, coins, type PayProblem, payProblems } from '@/content/coins';

/** Which coin to pay with, for a product that is bought now, an extra server slot, or an order that is waiting for its money. */
export function CoinPicker({ product, order, slot, now, label }: { product?: string; order?: string; /** A licence id, to buy it an extra server slot. */ slot?: string; /** The coin chosen before. */ now?: string; label: string }) {
  const [problem, setProblem] = useState<PayProblem>();
  const [busy, start] = useTransition();
  return (
    <form
      className="coins"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        const coin = String(new FormData(event.currentTarget).get('coin') ?? '');
        setProblem(undefined);
        start(async () => {
          try {
            const refusal = await (order ? payWith(order, coin) : slot ? addServerSlot(slot, coin) : buy(product!, coin));
            if (refusal) setProblem(refusal.problem);
          } catch (error) {
            unstable_rethrow(error);
            setProblem('failed');
          }
        });
      }}
    >
      <fieldset>
        <legend>{checkout.choose}</legend>
        {coins.map((coin, i) => (
          <label key={coin.id}>
            <input type="radio" name="coin" value={coin.id} defaultChecked={now ? coin.id === now : i === 0} />
            <span><b>{coin.name}</b>{coin.network !== coin.name && <small>{coin.network}</small>}</span>
            <small>Arrives in {coin.wait}</small>
          </label>
        ))}
      </fieldset>
      <button className="button" type="submit" aria-disabled={busy}>{busy ? checkout.busy : label}</button>
      <p className="field-error" role="alert">{problem && payProblems[problem]}</p>
    </form>
  );
}
