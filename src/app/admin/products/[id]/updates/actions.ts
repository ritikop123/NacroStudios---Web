'use server';

import { MOST, partsOf } from '@/content/files';
import { rowId } from '@/lib/admin';
import { query, transaction, type Query } from '@/lib/db';
import { requireAdmin, type User } from '@/lib/session';

type Outcome = { problem?: string };
type Words = { version: string; notes: string };

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const code = (error: unknown) => (error as { code?: string } | null)?.code;
const GONE = 'This product or version no longer exists. Reload the page.';

/** Makes room for a file. Its pieces go to /admin/files/<id>/<part>, and publish() turns it into a version. */
export async function startFile(productId: string, name: string, size: number): Promise<{ problem: string } | { id: string }> {
  const admin = await requireAdmin();
  if (!rowId(productId)) return { problem: GONE };
  // Without characters that a computer refuses in a file name.
  const clean = text(name).replace(/[\u0000-\u001f\u007f<>:"/\\|?*\u202a-\u202e\u2066-\u2069]/g, '').slice(-120);
  if (!/.\.(jar|zip)$/i.test(clean)) return { problem: 'Choose a .jar or .zip file.' };
  if (!Number.isInteger(size) || size < 1) return { problem: 'This file is empty.' };
  if (size > MOST) return { problem: `This file is too large. The most is ${MOST / 1_000_000} MB.` };
  // Uploads that were never finished.
  await query(`delete from files where created_at < now() - interval '1 day' and not exists (select from releases where file_id = files.id)`);
  const [file] = await query<{ id: string }>('insert into files (product_id, name, size, uploaded_by) select id, $2, $3, $4 from products where id = $1 returning id', [productId, clean, size, admin.id]);
  return file ?? { problem: GONE };
}

function check({ version, notes }: Words): Words | string {
  const clean = { version: text(version).replace(/^v(?=\d)/i, ''), notes: text(notes).replace(/\r\n?/g, '\n') };
  if (!/^[a-z0-9][a-z0-9.+_ -]{0,29}$/i.test(clean.version)) return 'Write the version as letters, numbers and dots, such as 1.2.0.';
  if (clean.notes.length > 5000) return 'Keep what changed under 5000 characters.';
  return clean;
}
const log = (run: Query, admin: User, action: string, productId: string, version: string) =>
  run(`insert into activity (user_id, action, subject, details) select $1, $2, 'product:' || id, json_build_object('name', name || ' ' || $4::text) from products where id = $3`, [admin.id, action, productId, version]);

/** Puts an uploaded file online as the newest version. Everyone who has the product can download it from then on. */
export async function publish(productId: string, fileId: string, typed: Words): Promise<Outcome> {
  const admin = await requireAdmin();
  const words = check(typed ?? {});
  if (typeof words === 'string') return { problem: words };
  if (!rowId(productId) || !/^[0-9a-f-]{36}$/.test(fileId)) return { problem: GONE };
  try {
    return await transaction(async (run): Promise<Outcome> => {
      // Held, so that two admins publishing at once can't both be the first version.
      const [product] = await run<{ versions: number }>('select (select count(*)::int from releases where product_id = products.id) as versions from products where id = $1 for update', [productId]);
      const [file] = await run<{ size: number; parts: number }>(
        'select size::float8 as size, (select count(*)::int from file_parts where file_id = files.id) as parts from files where id = $1 and product_id = $2', [fileId, productId]);
      if (!product || !file) return { problem: GONE };
      if (file.parts !== partsOf(file.size)) return { problem: 'The file did not arrive completely. Choose it again.' };
      if (product.versions && !words.notes) return { problem: 'Write what changed, so players can see it.' };
      await run('insert into releases (product_id, version, notes, file_id, published_at) values ($1, $2, $3, $4, clock_timestamp())', [productId, words.version, words.notes, fileId]);
      await log(run, admin, 'admin.release.added', productId, words.version);
      return {};
    });
  } catch (error) {
    if (code(error) === '23505') return { problem: `Version ${words.version} already exists. Give this one a new number.` };
    throw error;
  }
}

/** Corrects a version's number or what changed in it. Its file stays the same. */
export async function saveRelease(id: string, typed: Words): Promise<Outcome> {
  await requireAdmin();
  const words = check(typed ?? {});
  if (typeof words === 'string') return { problem: words };
  if (!rowId(id)) return { problem: GONE };
  try {
    const [saved] = await query('update releases set version = $2, notes = $3 where id = $1 returning id', [id, words.version, words.notes]);
    return saved ? {} : { problem: GONE };
  } catch (error) {
    if (code(error) === '23505') return { problem: `Version ${words.version} already exists.` };
    throw error;
  }
}

/** Deletes a version and its file. The one before it becomes the latest again. */
export async function deleteRelease(id: string): Promise<Outcome> {
  const admin = await requireAdmin();
  if (!rowId(id)) return { problem: GONE };
  return transaction(async (run) => {
    const [gone] = await run<{ product: string; version: string; file: string }>('delete from releases where id = $1 returning product_id::text as product, version, file_id as file', [id]);
    if (!gone) return { problem: GONE };
    await run('delete from files where id = $1', [gone.file]);
    await log(run, admin, 'admin.release.deleted', gone.product, gone.version);
    return {};
  });
}
