import 'server-only';
import type { FileRelease, Release } from '@/content/files';
import { query } from './db';
import type { User } from './session';

/** Whether an account may download a product: it paid for it or got it for free, or was given a licence by hand. A paused, revoked or refunded one may not. */
const owns = (product: string, user: string) => `(
  exists (select from order_items i join orders o on o.id = i.order_id
    where i.product_id = ${product} and o.user_id = ${user} and o.status = 'paid'
      and not exists (select from licences l where l.order_item_id = i.id and l.status <> 'active'))
  or exists (select from licences l where l.product_id = ${product} and l.user_id = ${user} and l.order_item_id is null
    and l.status = 'active' and (l.expires_at is null or l.expires_at > now())))`;

/** Every version of a product, newest first. */
export const releasesOf = (productId: string) =>
  query<Release>(
    `select id::text, version, notes, published_at as at from releases where product_id = $1 and published_at is not null order by published_at desc, id desc`, [productId]);

export const mayDownload = async (user: User, productId: string) =>
  (await query<{ yes: boolean }>(`select ${owns('$1::bigint', '$2::bigint')} as yes`, [productId, user.id]))[0].yes;

export type Owned = { id: string; name: string; category: string; slug: string; releases: FileRelease[]; /** The newest version this account downloaded. */ have: string | null };

/** Everything an account may download, with what changed in each version. */
export async function downloadsOf(user: User): Promise<Owned[]> {
  try {
    const rows = await query<Omit<Owned, 'releases'> & { releases: (Omit<FileRelease, 'at'> & { at: string })[] }>(
      `select p.id::text, p.name, p.category_id as category, p.slug,
         (select coalesce(json_agg(json_build_object('id', r.id::text, 'version', r.version, 'notes', r.notes, 'at', r.published_at, 'file', f.name, 'size', f.size)
            order by r.published_at desc, r.id desc), '[]')
          from releases r join files f on f.id = r.file_id where r.product_id = p.id and r.published_at is not null) as releases,
         (select r.id::text from releases r join downloads d on d.release_id = r.id where r.product_id = p.id and d.user_id = $1
          order by r.published_at desc, r.id desc limit 1) as have
       from products p where ${owns('p.id', '$1::bigint')} order by p.name, p.id`, [user.id]);
    // JSON has no dates.
    return rows.map((row) => ({ ...row, releases: row.releases.map((release) => ({ ...release, at: new Date(release.at) })) }));
  } catch (error) {
    // Before migration 007 there is nothing to download, and the rest of the client area should still work.
    if (!['42P01', '42703'].includes((error as { code?: string }).code ?? '')) throw error;
    console.error('Migration 007 is missing:', error);
    return [];
  }
}

/** The file of one version, when this account may have it. Admins may have all of them. */
export const fileFor = async (user: User, releaseId: string) =>
  (await query<{ id: string; name: string; size: number }>(
    `select f.id, f.name, f.size::float8 as size from releases r join files f on f.id = r.file_id
     where r.id = $1 and r.published_at is not null and ($3 or ${owns('r.product_id', '$2::bigint')})`, [releaseId, user.id, user.role === 'admin']))[0];

export const filePart = async (fileId: string, part: number) =>
  (await query<{ bytes: Buffer }>('select bytes from file_parts where file_id = $1 and part = $2', [fileId, part]))[0]?.bytes;

export const noteDownload = (user: User, releaseId: string) =>
  query('insert into downloads (user_id, release_id) values ($1, $2) on conflict (user_id, release_id) do update set created_at = now()', [user.id, releaseId]);

export type AdminRelease = FileRelease & { downloads: number };
/** Every version of a product with its file, for the dashboard. */
export const adminReleases = (productId: string) =>
  query<AdminRelease>(
    `select r.id::text, r.version, r.notes, r.published_at as at, f.name as file, f.size::float8 as size,
       (select count(*)::int from downloads where release_id = r.id) as downloads
     from releases r join files f on f.id = r.file_id where r.product_id = $1 order by r.published_at desc, r.id desc`, [productId]);
