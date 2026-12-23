import type { Block, Fact, Photo, Shot } from '@/content/blocks';
import { query } from './db';

export type Status = 'draft' | 'published' | 'retired';
export type Product = {
  id: string; category: string; slug: string; name: string; summary: string; points: string[]; works: string;
  image: Photo | null; alt: string; cents: number; currency: string; status: Status;
};
export type FullProduct = Product & { facts: Fact[]; gallery: Shot[]; video: string; blocks: Block[] };

const card = `id::text, category_id as category, slug, name, summary, points, works, image, image_alt as alt, price_cents as cents, currency, status`;

/** What the shop shows in one category, in order. */
export const listed = (category: string) =>
  query<Product>(`select ${card} from products where category_id = $1 and status = 'published' order by position, id`, [category]);

/** One product with its page, whatever its status: the caller decides who may see a draft. */
export const productAt = async (category: string, slug: string) =>
  (await query<FullProduct>(`select ${card}, facts, gallery, video, blocks from products where category_id = $1 and slug = $2`, [category, slug]))[0];
