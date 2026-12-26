import { rowId } from '@/lib/admin';
import { billOf, checkPayments } from '@/lib/payments';
import { getUser } from '@/lib/session';

/** The open payment page asks this every few seconds. It looks for the money too, so nobody waits for the timer. */
export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = rowId((await params).id);
  const user = id && await getUser();
  if (!user) return Response.json({}, { status: 404 });
  await checkPayments().catch((error) => console.error('Checking payments failed:', error));
  const bill = await billOf(user.id, id);
  return bill ? Response.json({ stage: bill.stage }, { headers: { 'cache-control': 'no-store' } }) : Response.json({}, { status: 404 });
}
