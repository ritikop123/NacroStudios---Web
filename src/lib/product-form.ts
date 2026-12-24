// Checks a product sent from the dashboard. The browser's word is never taken for its shape.
import type { Block, Fact, Photo, Shot } from '@/content/blocks';
import { categories } from '@/content/products';
import { cleanBlocks, photo, Refused, refuse, text, videoLink } from './description';
import type { Status } from './shop';

export type ProductForm = {
  category: string; slug: string; name: string; summary: string; points: string[]; works: string; image: Photo | null; alt: string;
  /** As typed, such as 9.99. */
  price: string; serverLimit: string; facts: Fact[]; gallery: Shot[]; video: string; blocks: Block[]; status: Status;
};
/** How many pictures go above the description. */
export const MOST_SHOTS = 15;

export type CleanProduct = Omit<ProductForm, 'price' | 'serverLimit'> & { cents: number; serverLimit: number | null };

export const toSlug = (name: string) => name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');

/** "9.99" to 999, without ever going through a fraction. */
export function toCents(price: string) {
  const found = /^\$?(\d{1,6})(?:\.(\d{1,2}))?$/.exec(price.trim());
  return found ? Number(found[1]) * 100 + Number((found[2] ?? '').padEnd(2, '0')) : undefined;
}

const many = (value: unknown, what: string, max: number): unknown[] =>
  !Array.isArray(value) ? [] : value.length > max ? refuse(`Too many ${what}. The most is ${max}.`) : value;
const lines = (value: unknown, what: string) => many(value, what, 100).map((item) => text(item, `One of the ${what}`, 1000)).filter(Boolean);
const pair = (value: unknown, what: string): [string, string] => {
  const [a, b] = Array.isArray(value) ? value : [];
  return [text(a, what, 300), text(b, what, 1000)];
};

/** The product ready to store, or one sentence about what to fix. */
export function cleanProduct(sent: ProductForm): CleanProduct | string {
  try {
    const form = (sent ?? {}) as ProductForm;
    const name = text(form.name, 'The name', 80) || refuse('Give the product a name.');
    const category = categories.find(({ id }) => id === form.category)?.id ?? refuse('Choose a category.');
    const slug = toSlug(text(form.slug, 'The page address', 60) || name) || refuse('Give the page address at least one letter or number.');
    const cents = toCents(text(form.price, 'The price', 20)) ?? refuse('Write the price as a number, such as 9.99.');
    const status = (['draft', 'published', 'retired'] as const).find((one) => one === form.status) ?? refuse('Choose a status.');
    const servers = text(form.serverLimit, 'The number of servers', 10);
    if (servers && !/^[1-9]\d{0,3}$/.test(servers)) refuse('Write the servers per licence as a whole number, or leave it empty.');
    const clean: CleanProduct = {
      name, category, slug, cents, status,
      summary: text(form.summary, 'The short description', 300),
      points: lines(form.points, 'points'),
      works: text(form.works, 'What it works on', 100),
      image: photo(form.image),
      alt: text(form.alt, 'The picture description', 300),
      serverLimit: servers ? Number(servers) : null,
      facts: many(form.facts, 'details', 30).map((fact) => pair(fact, 'A detail')).filter(([a, b]) => a && b),
      gallery: many(form.gallery, 'pictures', MOST_SHOTS).flatMap((shot) => {
        const { image, alt } = (shot ?? {}) as Partial<Shot>;
        const clean = photo(image);
        return clean ? [{ image: clean, alt: text(alt, 'A picture description', 300) }] : [];
      }),
      video: videoLink(form.video),
      blocks: cleanBlocks(form.blocks),
    };
    if (status === 'published') {
      if (!clean.summary) refuse('Write a short description before publishing.');
      if (!clean.image) refuse('Add a main picture before publishing.');
    }
    return clean;
  } catch (error) {
    if (error instanceof Refused) return error.message;
    throw error;
  }
}
