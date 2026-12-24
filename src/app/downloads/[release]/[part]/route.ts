import { partsOf } from '@/content/files';
import { rowId } from '@/lib/admin';
import { fileFor, filePart, noteDownload } from '@/lib/releases';
import { getUser } from '@/lib/session';

/** One piece of a file. Whether the account may have it is checked again for every piece. */
export async function GET(_: Request, { params }: { params: Promise<{ release: string; part: string }> }) {
  const { release, part } = await params;
  const id = rowId(release);
  const user = await getUser();
  if (!user) return new Response('Logged out', { status: 401 });
  const file = id && /^\d{1,4}$/.test(part) && await fileFor(user, id);
  const bytes = file && await filePart(file.id, Number(part));
  if (!bytes) return new Response('Not found', { status: 404 });
  if (Number(part) === partsOf(file.size) - 1) await noteDownload(user, id!);
  return new Response(new Uint8Array(bytes), {
    headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}
