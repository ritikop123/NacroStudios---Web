'use client';

import { unstable_rethrow } from 'next/navigation';
import { useState, useTransition } from 'react';
import { buy } from '@/app/checkout/actions';
import { checkout, type PayProblem, payProblems } from '@/content/coins';

/** For a product that costs nothing. */
export function FreeButton({ product }: { product: string }) {
  const [problem, setProblem] = useState<PayProblem>();
  const [busy, start] = useTransition();
  return (
    <>
      <p>This one is free. It goes straight to your client area.</p>
      <button type="button" className="button" disabled={busy} onClick={() => start(async () => {
        try {
          setProblem((await buy(product, ''))?.problem);
        } catch (error) {
          unstable_rethrow(error);
          setProblem('failed');
        }
      })}>{busy ? checkout.busy : 'Get it for free'}</button>
      <p className="field-error" role="alert">{problem && payProblems[problem]}</p>
    </>
  );
}
