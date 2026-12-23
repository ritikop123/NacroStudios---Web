import { requireAdmin } from '@/lib/session';
import { query } from '@/lib/db';

const MOST = 5_000_000;
const starts: [type: string, test: (bytes: Buffer) => boolean][] = [
  ['image/webp', (bytes) => bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP'],
  ['image/png', (bytes) => bytes.toString('latin1', 1, 4) === 'PNG' && bytes[0] === 0x89],
  ['image/jpeg', (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff],
];

/** Keeps one uploaded picture and answers with its address. */
export async function POST(request: Request) {
  const admin = await requireAdmin();
  // Another site can't make a signed-in admin's browser upload here.
  const origin = request.headers.get('origin');
  if (!origin || URL.parse(origin)?.host !== request.headers.get('host')) return Response.json({ problem: 'Upload pictures from the dashboard.' }, { status: 403 });
  if (Number(request.headers.get('content-length')) > MOST) return Response.json({ problem: 'This picture is too large.' }, { status: 413 });
  const bytes = Buffer.from(await request.arrayBuffer());
  if (bytes.length > MOST) return Response.json({ problem: 'This picture is too large.' }, { status: 413 });
  // Judged by its content, not by what the browser calls it.
  const type = starts.find(([, test]) => test(bytes))?.[0];
  if (!type) return Response.json({ problem: 'Use a PNG, JPG or WebP picture.' }, { status: 415 });
  const [{ id }] = await query<{ id: string }>('insert into pictures (type, bytes, uploaded_by) values ($1, $2, $3) returning id', [type, bytes, admin.id]);
  return Response.json({ src: `/media/${id}` });
}
