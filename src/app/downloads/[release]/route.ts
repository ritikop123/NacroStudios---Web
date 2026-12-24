import { rowId } from '@/lib/admin';
import { fileFor } from '@/lib/releases';
import { getUser } from '@/lib/session';

/** What a file is called and how long it is. Its pieces are at /downloads/<release>/<part>. */
export async function GET(_: Request, { params }: { params: Promise<{ release: string }> }) {
  const id = rowId((await params).release);
  const user = await getUser();
  if (!user) return Response.json({ problem: 'You are logged out. Log in and try again.' }, { status: 401 });
  const file = id && await fileFor(user, id);
  if (!file) return Response.json({ problem: 'This file is not available to your account.' }, { status: 404 });
  return Response.json({ name: file.name, size: file.size }, { headers: { 'Cache-Control': 'private, no-store' } });
}
