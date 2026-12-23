import { query } from '@/lib/db';

/** A picture an admin uploaded. Its address never shows anything else, so browsers may keep it for good. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [picture] = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) ? await query<{ type: string; bytes: Buffer }>('select type, bytes from pictures where id = $1', [id]) : [];
  if (!picture) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(picture.bytes), {
    headers: { 'Content-Type': picture.type, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' },
  });
}
