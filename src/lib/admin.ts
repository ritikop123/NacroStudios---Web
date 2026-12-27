// What the admin dashboard reads. Every page that calls these first calls requireAdmin().
import { query } from './db';
import type { AbuseFlag } from './licence-abuse';
import type { FullProduct, Product } from './shop';

export const PAGE = 25;
/** One row more than a page, to know whether there is a next one. */
const page = (number: number) => `limit ${PAGE + 1} offset ${(number - 1) * PAGE}`;
/** Text typed in a search box, for `ilike`, with its wildcards taken literally. */
const like = (text: string) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

export type OrderStatus = 'pending' | 'paid' | 'cancelled' | 'refunded';
export type OrderRow = { id: string; status: OrderStatus; cents: number; currency: string; at: Date; userId: string; username: string; email: string; items: string[] };
export type OrderItem = { name: string; cents: number; category: string; slug: string };
export type OrderPage = OrderRow & { paidAt: Date | null; provider: string | null; reference: string | null; lines: OrderItem[] };

const orderRow = `o.id::text, o.status, o.total_cents as cents, o.currency, o.created_at as at, u.id::text as "userId", u.username, u.email,
  array(select name from order_items where order_id = o.id order by id) as items`;

export const orders = (filter: { status?: string; category?: string; search?: string; user?: string; page?: number } = {}) =>
  query<OrderRow>(
    `select ${orderRow} from orders o join users u on u.id = o.user_id
     where ($1::text is null or o.status = $1)
       and ($2::text is null or exists (select from order_items i join products p on p.id = i.product_id where i.order_id = o.id and p.category_id = $2))
       and ($3::text is null or u.username ilike $3 or u.email ilike $3 or o.id::text = $4)
       and ($5::bigint is null or o.user_id = $5)
     order by o.created_at desc, o.id desc ${page(filter.page ?? 1)}`,
    [filter.status ?? null, filter.category ?? null, filter.search ? like(filter.search) : null, filter.search?.replace(/^#/, '') ?? null, filter.user ?? null],
  );

export const order = async (id: string) =>
  (await query<OrderPage>(
    `select ${orderRow}, o.paid_at as "paidAt", o.payment_provider as provider, o.payment_reference as reference,
       (select coalesce(json_agg(json_build_object('name', i.name, 'cents', i.price_cents, 'category', p.category_id, 'slug', p.slug) order by i.id), '[]')
        from order_items i join products p on p.id = i.product_id where i.order_id = o.id) as lines
     from orders o join users u on u.id = o.user_id where o.id = $1`, [id],
  ))[0];

export type UserRow = { id: string; username: string; email: string; role: 'customer' | 'admin'; disabled: boolean; joined: Date; /** Browsers signed in now. */ sessions: number; orders: number };

export const users = (filter: { show?: string; search?: string; page?: number } = {}) =>
  query<UserRow>(
    `select * from (
       select u.id::text, u.username, u.email, u.role, u.disabled_at is not null as disabled, u.created_at as joined,
         (select count(*)::int from sessions where user_id = u.id and expires_at > now()) as sessions,
         (select count(*)::int from orders where user_id = u.id) as orders
       from users u where $1::text is null or u.username ilike $1 or u.email ilike $1
     ) found
     where case $2 when 'online' then sessions > 0 and not disabled when 'admins' then role = 'admin' else true end
     order by joined desc, id::bigint desc ${page(filter.page ?? 1)}`,
    [filter.search ? like(filter.search) : null, filter.show ?? ''],
  );

export type ProductRow = Product & { sold: number; /** The latest version customers can download. */ version: string | null };
export const products = () =>
  query<ProductRow>(
    `select id::text, category_id as category, slug, name, summary, points, works, image, image_alt as alt, price_cents as cents, currency, status,
       (select count(*)::int from order_items i join orders o on o.id = i.order_id where i.product_id = products.id and o.status = 'paid') as sold,
       (select version from releases where product_id = products.id and published_at is not null order by published_at desc, id desc limit 1) as version
     from products order by position, id`);

export type EditableProduct = FullProduct & { serverLimit: number | null; /** Changes with every save, to notice when two people edit at once. */ stamp: string };
export const product = async (id: string) =>
  (await query<EditableProduct>(
    `select id::text, category_id as category, slug, name, summary, points, works, image, image_alt as alt, price_cents as cents, currency, status,
       facts, gallery, video, blocks, server_limit as "serverLimit", updated_at::text as stamp from products where id = $1`, [id],
  ))[0];

export type Totals = { orders: number; cents: number; users: number; online: number; products: number };
export const totals = async () =>
  (await query<Totals>(
    `select (select count(*)::int from orders where status = 'paid') as orders,
       (select coalesce(sum(total_cents), 0)::float8 from orders where status = 'paid') as cents,
       (select count(*)::int from users) as users,
       (select count(distinct s.user_id)::int from sessions s join users u on u.id = s.user_id where s.expires_at > now() and u.disabled_at is null) as online,
       (select count(*)::int from products where status = 'published') as products`))[0];

export type Activity = { id: string; action: string; name: string | null; status: string | null; by: string | null; at: Date };
/** The latest changes made in the dashboard. */
export const activity = () =>
  query<Activity>(
    `select a.id::text, a.action, a.details->>'name' as name, a.details->>'status' as status, u.username as by, a.created_at as at
     from activity a left join users u on u.id = a.user_id where a.action like 'admin.%' order by a.created_at desc, a.id desc limit 8`);

export type LicenceStatus = 'active' | 'suspended' | 'revoked';
export type LicenceRow = {
  id: string; key: string; status: LicenceStatus; product: string; category: string; slug: string;
  username: string; email: string; userId: string; serverLimit: number; servers: number; byHand: boolean; created: Date;
  flags: AbuseFlag[]; autoPaused: boolean; checks24h: number; distinctIps24h: number;
};

/** Licences for the admin dashboard, newest first, filterable by status ('flagged' or state) or holder/key. */
export const licences = async (filter: { status?: string; search?: string; page?: number } = {}): Promise<LicenceRow[]> => {
  const onlyFlagged = filter.status === 'flagged';
  const statusParam = onlyFlagged ? null : (filter.status ?? null);
  const searchParam = filter.search ? like(filter.search) : null;
  const pageSql = page(filter.page ?? 1);

  try {
    return await query<LicenceRow>(
      `select l.id::text, l.licence_key as key, l.status, p.name as product, p.category_id as category, p.slug,
         u.username, u.email, u.id::text as "userId", l.server_limit as "serverLimit",
         (select count(*)::int from licence_servers s where s.licence_id = l.id) as servers,
         l.order_item_id is null as "byHand", l.created_at as created,
         coalesce(l.abuse_flags, '[]'::jsonb) as flags,
         l.auto_paused_at is not null as "autoPaused",
         (select count(*)::int from licence_checks c where c.licence_id = l.id and c.created_at >= now() - interval '24 hours') as "checks24h",
         (select count(distinct c.ip)::int from licence_checks c where c.licence_id = l.id and c.created_at >= now() - interval '24 hours') as "distinctIps24h"
       from licences l join products p on p.id = l.product_id join users u on u.id = l.user_id
       where ($1::text is null or l.status = $1)
         and (not $3::boolean or jsonb_array_length(coalesce(l.abuse_flags, '[]'::jsonb)) > 0)
         and ($2::text is null or u.username ilike $2 or u.email ilike $2 or l.licence_key ilike $2)
       order by (jsonb_array_length(coalesce(l.abuse_flags, '[]'::jsonb)) > 0) desc, l.created_at desc, l.id desc ${pageSql}`,
      [statusParam, searchParam, onlyFlagged],
    );
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    if (code !== '42P01' && code !== '42703') throw error;

    // Fallback when 006_licence_abuse.sql has not been applied to the database yet: read check & flag logs from `activity`.
    return query<LicenceRow>(
      `with latest_clear as (
         select subject, max(created_at) as cleared_at from activity
         where action = 'admin.licence.flag_cleared' group by subject
       ),
       latest_flag as (
         select distinct on (a.subject) a.subject,
           coalesce(a.details->'flags', '[]'::jsonb) as flags,
           coalesce((a.details->>'autoPaused')::boolean, false) as auto_paused
         from activity a left join latest_clear lc on lc.subject = a.subject
         where a.action = 'licence.flagged' and (lc.cleared_at is null or a.created_at > lc.cleared_at)
         order by a.subject, a.created_at desc
       )
       select l.id::text, l.licence_key as key, l.status, p.name as product, p.category_id as category, p.slug,
         u.username, u.email, u.id::text as "userId", l.server_limit as "serverLimit",
         (select count(*)::int from licence_servers s where s.licence_id = l.id) as servers,
         l.order_item_id is null as "byHand", l.created_at as created,
         coalesce(lf.flags, '[]'::jsonb) as flags,
         coalesce(lf.auto_paused, false) as "autoPaused",
         (select count(*)::int from activity c where c.subject = 'licence:' || l.id::text and c.action = 'licence.check' and c.created_at >= now() - interval '24 hours') as "checks24h",
         (select count(distinct c.details->>'ip')::int from activity c where c.subject = 'licence:' || l.id::text and c.action = 'licence.check' and c.created_at >= now() - interval '24 hours') as "distinctIps24h"
       from licences l
       join products p on p.id = l.product_id
       join users u on u.id = l.user_id
       left join latest_flag lf on lf.subject = 'licence:' || l.id::text
       where ($1::text is null or l.status = $1)
         and (not $3::boolean or jsonb_array_length(coalesce(lf.flags, '[]'::jsonb)) > 0)
         and ($2::text is null or u.username ilike $2 or u.email ilike $2 or l.licence_key ilike $2)
       order by (jsonb_array_length(coalesce(lf.flags, '[]'::jsonb)) > 0) desc, l.created_at desc, l.id desc ${pageSql}`,
      [statusParam, searchParam, onlyFlagged],
    );
  }
};

/** Products a licence can be granted for: those that need one (a server limit) and aren't retired. */
export const licenceProducts = () =>
  query<{ id: string; name: string; serverLimit: number }>(
    `select id::text, name, server_limit as "serverLimit" from products where server_limit is not null and status <> 'retired' order by name`);

/** A row's number from the address bar, or undefined when it can't be one. */
export const rowId = (text: string) => (/^[1-9]\d{0,17}$/.test(text) ? text : undefined);

/** Search and filter words from the address bar. */
export type Search = Promise<Record<string, string | string[] | undefined>>;
export const word = (value: string | string[] | undefined) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, 100) : undefined);
export const pageNumber = (value: string | string[] | undefined) => Math.min(Math.max(Number.parseInt(String(value ?? 1), 10) || 1, 1), 10000);
