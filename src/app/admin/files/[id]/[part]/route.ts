import { partLength, partsOf } from '@/content/files';
import { query } from '@/lib/db';
import { requireAdmin } from '@/lib/session';

/** Keeps one piece of a file that startFile() announced. Sending a piece again replaces it. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string; part: string }> }) {
  await requireAdmin();
  // Another site can't make a signed-in admin's browser upload here.
  const origin = request.headers.get('origin');
  if (!origin || URL.parse(origin)?.host !== request.headers.get('host')) return Response.json({ problem: 'Upload files from the dashboard.' }, { status: 403 });
  const { id, part: typed } = await params;
  const part = /^\d{1,4}$/.test(typed) ? Number(typed) : -1;
  const [file] = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)
    ? await query<{ size: number }>('select size::float8 as size from files where id = $1 and not exists (select from releases where file_id = files.id)', [id]) : [];
  if (!file || part < 0 || part >= partsOf(file.size)) return Response.json({ problem: 'This upload has ended. Choose the file again.' }, { status: 404 });
  const length = partLength(file.size, part);
  if (Number(request.headers.get('content-length') ?? length) !== length) return Response.json({ problem: 'The file changed while it was uploading. Choose it again.' }, { status: 400 });
  const bytes = Buffer.from(await request.arrayBuffer());
  if (bytes.length !== length) return Response.json({ problem: 'The file changed while it was uploading. Choose it again.' }, { status: 400 });
  // A jar is a zip too, and every zip that holds something starts like this.
  if (part === 0 && bytes.toString('latin1', 0, 4) !== 'PK\x03\x04') return Response.json({ problem: 'This is not a working jar or zip file.' }, { status: 415 });
  await query('insert into file_parts (file_id, part, bytes) values ($1, $2, $3) on conflict (file_id, part) do update set bytes = excluded.bytes', [id, part, bytes]);
  return Response.json({});
}
