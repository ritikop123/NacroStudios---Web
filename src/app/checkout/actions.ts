'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { PayProblem } from '@/content/coins';
import { rowId } from '@/lib/admin';
import { changeCoin, claim, startOrder, startSlotOrder } from '@/lib/payments';
import { requireUser } from '@/lib/session';

type Refusal = { problem: PayProblem } | undefined;

/** Comes back only when refused: otherwise it moves on to the order's page. */
async function go(work: () => Promise<{ order: string } | { problem: PayProblem }>): Promise<Refusal> {
  let done: Awaited<ReturnType<typeof work>>;
  try {
    done = await work();
  } catch (error) {
    console.error('Starting a payment failed:', error);
    return { problem: 'failed' };
  }
  if ('problem' in done) return done;
  revalidatePath(`/orders/${done.order}`);
  redirect(`/orders/${done.order}`);
}

export async function buy(productId: string, coin: string): Promise<Refusal> {
  const user = await requireUser();
  if (!rowId(String(productId))) return { problem: 'gone' };
  return go(() => startOrder(user, String(productId), String(coin)));
}

export async function addServerSlot(licenceId: string, coin: string): Promise<Refusal> {
  const user = await requireUser();
  if (!rowId(String(licenceId))) return { problem: 'notOwned' };
  return go(() => startSlotOrder(user, String(licenceId), String(coin)));
}

export async function payWith(orderId: string, coin: string): Promise<Refusal> {
  const user = await requireUser();
  if (!rowId(String(orderId))) return { problem: 'settled' };
  return go(() => changeCoin(user, String(orderId), String(coin)));
}

export async function sayPaid(orderId: string, text: string): Promise<{ problem?: PayProblem }> {
  const user = await requireUser();
  if (!rowId(String(orderId))) return { problem: 'settled' };
  try {
    const kept = await claim(user.id, String(orderId), String(text).slice(0, 500));
    if (!kept.problem) revalidatePath(`/orders/${orderId}`);
    return kept;
  } catch (error) {
    console.error('Keeping a transaction ID failed:', error);
    return { problem: 'failed' };
  }
}
