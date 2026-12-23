// Checks a product sent from the dashboard. The browser's word is never taken for its shape.
import type { Block, Fact, Photo, Picture } from '@/content/blocks';
import { categories } from '@/content/products';
import type { Status } from './shop';
import { videoId } from './video';

export type ProductForm = {
  category: string; slug: string; name: string; summary: string; points: string[]; works: string; image: Photo | null; alt: string;
  /** As typed, such as 9.99. */
  price: string; serverLimit: string; facts: Fact[]; blocks: Block[]; status: Status;
};
export type CleanProduct = Omit<ProductForm, 'price' | 'serverLimit'> & { cents: number; serverLimit: number | null };

export const toSlug = (name: string) => name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');

/** "9.99" to 999, without ever going through a fraction. */
export function toCents(price: string) {
  const found = /^\$?(\d{1,6})(?:\.(\d{1,2}))?$/.exec(price.trim());
  return found ? Number(found[1]) * 100 + Number((found[2] ?? '').padEnd(2, '0')) : undefined;
}

class Refused extends Error {}
const refuse = (message: string): never => { throw new Refused(message); };

const text = (value: unknown, what: string, max: number) => {
  const clean = typeof value === 'string' ? value.replace(/\r\n/g, '\n').replaceAll('\0', '').trim() : '';
  return clean.length > max ? refuse(`${what} is too long. Keep it under ${max} characters.`) : clean;
};
const many = (value: unknown, what: string, max: number): unknown[] =>
  !Array.isArray(value) ? [] : value.length > max ? refuse(`Too many ${what}. The most is ${max}.`) : value;
const lines = (value: unknown, what: string) => many(value, what, 100).map((item) => text(item, `One of the ${what}`, 1000)).filter(Boolean);
const pair = (value: unknown, what: string): [string, string] => {
  const [a, b] = Array.isArray(value) ? value : [];
  return [text(a, what, 300), text(b, what, 1000)];
};
const photo = (value: unknown): Photo | null => {
  const { src, width, height } = (value ?? {}) as Partial<Photo>;
  // Only our own pictures: an address on another site could disappear, change or track visitors.
  if (typeof src !== 'string' || !/^\/(media\/[0-9a-f-]{36}|pictures\/[\w-]+\.(webp|png|jpg))$/.test(src)) return null;
  const size = (side: unknown) => Number.isInteger(side) && (side as number) > 0 && (side as number) <= 10000;
  return size(width) && size(height) ? { src, width: width!, height: height! } : null;
};
const picture = (value: unknown): Picture | undefined => {
  const { image, alt, caption } = (value ?? {}) as Partial<Picture>;
  const clean = photo(image);
  const below = text(caption, 'A caption', 300);
  return clean ? { image: clean, alt: text(alt, 'A picture description', 300), ...(below && { caption: below }) } : undefined;
};

/** The block without its empty parts, or undefined when nothing is left of it. */
function block(value: unknown): Block | undefined {
  const it = (value ?? {}) as Record<string, unknown>;
  switch (it.type) {
    case 'heading': { const words = text(it.text, 'A heading', 200); return words ? { type: 'heading', text: words } : undefined; }
    case 'text': { const words = text(it.text, 'A text', 5000); return words ? { type: 'text', text: words } : undefined; }
    case 'list': case 'steps': { const items = lines(it.items, 'list items'); return items.length ? { type: it.type, items } : undefined; }
    case 'picture': { const one = picture(it); return one && { type: 'picture', ...one }; }
    case 'pictures': { const items = many(it.items, 'pictures side by side', 20).map(picture).filter((one) => one !== undefined); return items.length ? { type: 'pictures', items } : undefined; }
    case 'video': {
      const title = text(it.title, 'A video title', 200);
      const link = text(it.link, 'A video link', 500);
      if (link && !videoId(link)) refuse(`"${link}" is not a YouTube video link.`);
      return title || link ? { type: 'video', title: title || 'Video', ...(link && { link }) } : undefined;
    }
    case 'table': {
      const rows = many(it.rows, 'table rows', 200).map((row) => pair(row, 'A table cell')).filter(([a, b]) => a || b);
      return rows.length ? { type: 'table', head: pair(it.head, 'A table heading'), rows } : undefined;
    }
    case 'code': {
      // Spaces at the start of the first line belong to the file.
      const raw = typeof it.text === 'string' ? it.text.replace(/\r\n/g, '\n').replaceAll('\0', '').replace(/^\n+|\s+$/g, '') : '';
      if (raw.length > 20000) refuse('A config file is too long. Keep it under 20000 characters.');
      return raw ? { type: 'code', name: text(it.name, 'A file name', 200) || 'config.yml', text: raw } : undefined;
    }
  }
}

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
      blocks: many(form.blocks, 'blocks', 200).map(block).filter((one) => one !== undefined),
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
