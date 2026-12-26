import { checkPayments } from '@/lib/payments';

// Called every minute by the website's timer (worker.mjs). It needs no password: it takes no instructions,
// tells nothing, and checkPayments() only looks at a coin again after a pause.
export async function POST() {
  try {
    await checkPayments();
  } catch (error) {
    console.error('Checking payments failed:', error);
    return new Response(null, { status: 503 });
  }
  return new Response(null, { status: 204 });
}
