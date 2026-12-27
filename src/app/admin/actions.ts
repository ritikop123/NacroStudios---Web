'use server';

import { requireAdmin } from '@/lib/session';
import { rowId } from '@/lib/admin';
import { query, transaction } from '@/lib/db';
import { grantLicence } from '@/lib/licence';
import { clearLicenceAbuseFlags } from '@/lib/licence-abuse';
import { type ByHand, giveTransfer, paidByHand, putAside } from '@/lib/payments';
import { cleanProduct, type ProductForm } from '@/lib/product-form';

export type Result = { problem: string } | { id: string; slug: string; stamp: string };

const code = (error: unknown) => (error as { code?: string } | null)?.code;

/** Adds a product, or saves an existing one when `id` is given. */
export async function saveProduct(id: string | null, stamp: string | null, form: ProductForm): Promise<Result> {
  const admin = await requireAdmin();
  const clean = cleanProduct(form);
  if (typeof clean === 'string') return { problem: clean };
  if (id !== null && !rowId(id)) return { problem: 'This product no longer exists.' };

  const values = [
    clean.category, clean.slug, clean.name, clean.summary, clean.points, clean.works, clean.image && JSON.stringify(clean.image), clean.alt,
    clean.cents, JSON.stringify(clean.facts), JSON.stringify(clean.blocks), clean.serverLimit, clean.status, JSON.stringify(clean.gallery), clean.video,
  ];
  try {
    return await transaction(async (query): Promise<Result> => {
      const [saved] = id
        ? await query<{ id: string; stamp: string }>(
          `update products set category_id = $1, slug = $2, name = $3, summary = $4, points = $5, works = $6, image = $7, image_alt = $8,
             price_cents = $9, facts = $10, blocks = $11, server_limit = $12, status = $13, gallery = $14, video = $15
           where id = $16 and updated_at = $17::timestamptz returning id::text, updated_at::text as stamp`, [...values, id, stamp])
        : await query<{ id: string; stamp: string }>(
          `insert into products (category_id, slug, name, summary, points, works, image, image_alt, price_cents, facts, blocks, server_limit, status, gallery, video, position)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, (select coalesce(max(position), -1) + 1 from products where category_id = $1))
           returning id::text, updated_at::text as stamp`, values);
      if (!saved) return { problem: 'Someone else changed or deleted this product while you had it open. Copy what you need and reload the page.' };
      await query('insert into activity (user_id, action, subject, details) values ($1, $2, $3, $4)',
        [admin.id, id ? 'admin.product.saved' : 'admin.product.added', `product:${saved.id}`, JSON.stringify({ name: clean.name, status: clean.status, cents: clean.cents })]);
      return { ...saved, slug: clean.slug };
    });
  } catch (error) {
    if (code(error) === '23505') return { problem: `Another product already uses the page address "${clean.slug}". Choose a different one.` };
    if (code(error) === '22007' || code(error) === '22008') return { problem: 'Reload the page and try again.' };
    throw error;
  }
}

/** Deletes a product nobody has ordered. One with orders can only be retired. */
export async function deleteProduct(id: string): Promise<{ problem?: string }> {
  const admin = await requireAdmin();
  if (!rowId(id)) return { problem: 'This product no longer exists.' };
  try {
    await transaction(async (query) => {
      const [gone] = await query<{ name: string }>('delete from products where id = $1 returning name', [id]);
      if (gone) await query('insert into activity (user_id, action, subject, details) values ($1, $2, $3, $4)', [admin.id, 'admin.product.deleted', `product:${id}`, JSON.stringify(gone)]);
    });
    return {};
  } catch (error) {
    if (code(error) === '23503') return { problem: 'Customers have ordered this product, so it stays in the records. Set it to retired to take it out of the shop.' };
    throw error;
  }
}

/** Makes someone an admin, or a customer again. */
export async function setAdmin(id: string, admin: boolean): Promise<{ problem?: string }> {
  const me = await requireAdmin();
  if (!rowId(id) || typeof admin !== 'boolean') return { problem: 'This account no longer exists.' };
  if (id === me.id) return { problem: 'You can\'t change your own access. Ask another admin to do it.' };
  return transaction(async (query) => {
    // Both rows are held, in one order, so two admins removing each other at the same moment can't leave none.
    const rows = await query<{ id: string; username: string; role: string; disabled: boolean }>(
      'select id::text, username, role, disabled_at is not null as disabled from users where id = any($1::bigint[]) order by users.id for update', [[me.id, id]]);
    if (rows.find((row) => row.id === me.id)?.role !== 'admin') return { problem: 'You are no longer an admin.' };
    const user = rows.find((row) => row.id === id);
    if (!user) return { problem: 'This account no longer exists.' };
    if (admin && user.disabled) return { problem: 'This account is disabled, so it can\'t be an admin.' };
    const role = admin ? 'admin' : 'customer';
    if (user.role === role) return {};
    await query('update users set role = $2 where id = $1', [id, role]);
    await query('insert into activity (user_id, action, subject, details) values ($1, $2, $3, $4)', [me.id, admin ? 'admin.user.promoted' : 'admin.user.demoted', `user:${id}`, JSON.stringify({ name: user.username })]);
    return {};
  });
}

export type GrantResult = { problem: string } | { ok: true; key: string };

/** Gives an account a licence for a product by hand, with no order behind it. For support and testing before checkout exists. */
export async function grantLicenceByHand(typed: { email: string; productId: string; serverLimit?: string }): Promise<GrantResult> {
  const admin = await requireAdmin();
  const email = (typeof typed?.email === 'string' ? typed.email : '').trim();
  const productId = typeof typed?.productId === 'string' ? typed.productId : '';
  if (!email) return { problem: 'Enter the customer\'s email address.' };
  if (!rowId(productId)) return { problem: 'Choose a product.' };
  const limit = typed?.serverLimit ? Number.parseInt(typed.serverLimit, 10) : undefined;
  if (limit !== undefined && (!Number.isInteger(limit) || limit < 1 || limit > 100)) return { problem: 'The server limit must be a whole number between 1 and 100.' };

  const [user] = await query<{ id: string; username: string }>('select id::text, username from users where lower(email) = lower($1)', [email]);
  if (!user) return { problem: `No account uses ${email}. The customer needs to register first.` };
  try {
    const licence = await grantLicence({ userId: user.id, productId, serverLimit: limit });
    await query('insert into activity (user_id, action, subject, details) values ($1, $2, $3, $4)',
      [admin.id, 'admin.licence.granted', `licence:${licence.id}`, JSON.stringify({ name: user.username })]);
    return { ok: true, key: licence.key };
  } catch (error) {
    if (code(error) === '23503') return { problem: 'That product no longer exists.' };
    console.error('Grant licence failed:', error);
    return { problem: 'Something went wrong. Try again in a moment.' };
  }
}

const LICENCE_STATES = ['active', 'suspended', 'revoked'] as const;
/** Pauses, resumes or revokes a licence. The plugin applies the change on the server's next restart. */
export async function setLicenceStatus(id: string, status: (typeof LICENCE_STATES)[number]): Promise<{ problem?: string }> {
  const admin = await requireAdmin();
  if (!rowId(id) || !LICENCE_STATES.includes(status)) return { problem: 'This licence no longer exists.' };
  const [changed] = await query<{ id: string }>('update licences set status = $2 where id = $1 returning id::text', [id, status]);
  if (!changed) return { problem: 'This licence no longer exists.' };
  await query('insert into activity (user_id, action, subject, details) values ($1, $2, $3, $4)',
    [admin.id, 'admin.licence.status', `licence:${id}`, JSON.stringify({ status })]);
  return {};
}

/** Clears abuse flags on a licence (and optionally resumes it if it was auto-paused). */
export async function clearLicenceFlags(id: string, resume = false): Promise<{ problem?: string }> {
  const admin = await requireAdmin();
  if (!rowId(id)) return { problem: 'This licence no longer exists.' };
  const ok = await clearLicenceAbuseFlags(id, admin.id, Boolean(resume));
  return ok ? {} : { problem: 'This licence no longer exists.' };
}

/** Uses money that arrived for an order it did not match by itself. */
export async function settleTransfer(id: string, order: string): Promise<ByHand> {
  const admin = await requireAdmin();
  const number = rowId(String(order).trim().replace(/^#/, ''));
  if (!number || !rowId(id)) return { problem: 'Enter the number of the order this pays for.' };
  return giveTransfer(admin, id, number);
}

/** Takes money that arrived off the list, when it was not for an order or was sent back. */
export async function dismissTransfer(id: string): Promise<ByHand> {
  await requireAdmin();
  return rowId(id) ? putAside(id) : {};
}

/** Marks an order paid after the admin checked the transaction themselves. */
export async function confirmOrder(id: string, transaction: string): Promise<ByHand> {
  const admin = await requireAdmin();
  return rowId(id) ? paidByHand(admin, id, String(transaction)) : { problem: 'This order no longer exists.' };
}
