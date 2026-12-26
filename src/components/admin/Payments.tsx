'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { confirmOrder, dismissTransfer, settleTransfer } from '@/app/admin/actions';

function useStep() {
  const router = useRouter();
  const [problem, setProblem] = useState<string>();
  const [busy, start] = useTransition();
  const run = (work: () => Promise<{ problem?: string }>) => start(async () => {
    const result = await work().catch(() => ({ problem: 'That didn\'t work. Check your connection and try again.' }));
    setProblem(result.problem);
    if (!result.problem) router.refresh();
  });
  return { problem, busy, run };
}

/** What to do with money that arrived but did not settle an order by itself. */
export function TransferSteps({ id, order }: { id: string; order: string | null }) {
  const { problem, busy, run } = useStep();
  return (
    <form className="access" onSubmit={(event) => {
      event.preventDefault();
      const typed = String(new FormData(event.currentTarget).get('order') ?? '');
      run(() => settleTransfer(id, typed));
    }}>
      <input className="order-number" name="order" type="text" inputMode="numeric" aria-label="Order number" placeholder="Order #" defaultValue={order ?? ''} disabled={busy} />
      <button type="submit" className="button small" disabled={busy}>Pays this order</button>
      <button type="button" className="button quiet small" disabled={busy} onClick={() => run(() => dismissTransfer(id))}>Put aside</button>
      {problem && <p className="field-error" role="alert">{problem}</p>}
    </form>
  );
}

/** Marks an order paid after an admin has seen the money themselves. */
export function ConfirmOrder({ id, claimed }: { id: string; claimed: string | null }) {
  const { problem, busy, run } = useStep();
  return (
    <form className="grant" onSubmit={(event) => {
      event.preventDefault();
      const typed = String(new FormData(event.currentTarget).get('txid') ?? '');
      run(() => confirmOrder(id, typed));
    }}>
      <label>Transaction ID<input name="txid" type="text" required autoComplete="off" spellCheck={false} defaultValue={claimed ?? ''} disabled={busy} /></label>
      <button type="submit" className="button" disabled={busy}>{busy ? 'Saving…' : 'Mark as paid'}</button>
      {problem && <p className="field-error" role="alert">{problem}</p>}
    </form>
  );
}
