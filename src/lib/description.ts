// Checks a description sent from the editor. Only what is listed here is kept, so nothing else can reach the page.
import { type Block, colours, type Mark, type Photo } from '@/content/blocks';
import { videoId } from './video';

/** One sentence for the admin about what to fix. */
export class Refused extends Error {}
export const refuse = (message: string): never => { throw new Refused(message); };

export const text = (value: unknown, what: string, max: number) => {
  const clean = typeof value === 'string' ? value.replace(/\r\n/g, '\n').replaceAll('\0', '').trim() : '';
  return clean.length > max ? refuse(`${what} is too long. Keep it under ${max} characters.`) : clean;
};

export function photo(value: unknown): Photo | null {
  const { src, width, height } = (value ?? {}) as Partial<Photo>;
  // Only our own pictures: an address on another site could disappear, change or track visitors.
  if (typeof src !== 'string' || !/^\/(media\/[0-9a-f-]{36}|pictures\/[\w-]+\.(webp|png|jpg))$/.test(src)) return null;
  const size = (side: unknown) => Number.isInteger(side) && (side as number) > 0 && (side as number) <= 10000;
  return size(width) && size(height) ? { src, width: width!, height: height! } : null;
}

export function videoLink(value: unknown) {
  const link = text(value, 'A video link', 500);
  return link && !videoId(link) ? refuse(`"${link}" is not a YouTube video link.`) : link;
}

/** The address a link leads to, or undefined when it isn't one a page should have. */
export function linkTo(value: unknown) {
  const href = typeof value === 'string' ? value.trim() : '';
  if (href.length > 2000) return;
  if (/^\/(?![/\\])/.test(href)) return href;
  const url = URL.parse(href);
  return url && ['https:', 'http:', 'mailto:'].includes(url.protocol) ? url.href : undefined;
}

const blocks = ['heading', 'paragraph', 'bulletList', 'orderedList', 'blockquote', 'callout', 'spoiler', 'codeBlock', 'table', 'picture', 'pictures', 'video', 'horizontalRule'];
const inline = ['text', 'hardBreak'];
/** What each piece may hold. One that isn't here holds nothing. */
const holds: Record<string, string[]> = {
  heading: inline, paragraph: inline, codeBlock: ['text'], bulletList: ['listItem'], orderedList: ['listItem'], pictures: ['picture'], table: ['tableRow'], tableRow: ['tableHeader', 'tableCell'],
  listItem: blocks, blockquote: blocks, callout: blocks, spoiler: blocks, tableHeader: blocks, tableCell: blocks,
};
/** Pieces that mean nothing when they are empty. */
const needsContent = ['heading', 'bulletList', 'orderedList', 'listItem', 'blockquote', 'callout', 'spoiler', 'codeBlock', 'table', 'tableRow', 'pictures'];
const plainMarks = ['bold', 'italic', 'underline', 'strike', 'code'];

function marks(value: unknown): Mark[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 10).flatMap((one): Mark[] => {
    const { type, attrs } = (one ?? {}) as Mark;
    if (plainMarks.includes(type)) return [{ type }];
    if (type === 'link') { const href = linkTo(attrs?.href); return href ? [{ type, attrs: { href } }] : []; }
    if (type === 'textStyle') { const colour = colours.find((known) => known.value === attrs?.color); return colour ? [{ type, attrs: { color: colour.value } }] : []; }
    return [];
  });
}

const span = (value: unknown) => (Number.isInteger(value) && (value as number) > 1 && (value as number) <= 20 ? value : 1);

function attributes(type: string, sent: Record<string, unknown>): Record<string, unknown> | undefined {
  const align = sent.textAlign === 'center' || sent.textAlign === 'right' ? { textAlign: sent.textAlign } : undefined;
  switch (type) {
    case 'heading': return { level: sent.level === 3 ? 3 : 2, ...align };
    case 'paragraph': return align;
    case 'spoiler': return { title: text(sent.title, 'A spoiler title', 200) };
    case 'codeBlock': return { name: text(sent.name, 'A file name', 200) };
    case 'video': return { link: videoLink(sent.link), title: text(sent.title, 'A video title', 200) };
    case 'picture': return { ...photo(sent), alt: text(sent.alt, 'A picture description', 300), caption: text(sent.caption, 'A caption', 300) };
    case 'tableHeader': case 'tableCell': return { colspan: span(sent.colspan), rowspan: span(sent.rowspan) };
  }
}

/** The description, ready to store. */
export function cleanBlocks(sent: unknown): Block[] {
  let pieces = 0;
  let letters = 0;
  const pass = (list: unknown, allowed: string[], depth: number): Block[] => {
    if (!Array.isArray(list)) return [];
    if (depth > 12) refuse('Something in the description is nested too deeply.');
    return list.flatMap((value): Block[] => {
      const node = (value ?? {}) as Block;
      if (!allowed.includes(node.type)) return [];
      if (++pieces > 10000) refuse('The description is too long.');
      if (node.type === 'text') {
        const words = typeof node.text === 'string' ? node.text.replaceAll('\0', '') : '';
        if ((letters += words.length) > 100000) refuse('The description is too long. Keep it under 100000 characters.');
        const styles = marks(node.marks);
        return words ? [{ type: 'text', text: words, ...(styles.length && { marks: styles }) }] : [];
      }
      const attrs = attributes(node.type, (node.attrs ?? {}) as Record<string, unknown>);
      if (node.type === 'picture' && !attrs?.src) return [];
      if (node.type === 'video' && !attrs?.link && !attrs?.title) return [];
      const content = holds[node.type] && pass(node.content, holds[node.type], depth + 1);
      if (!content?.length && needsContent.includes(node.type)) return [];
      // Blank lines: the page already leaves space between paragraphs.
      if (!content?.length && node.type === 'paragraph' && depth === 0) return [];
      return [{ type: node.type, ...(attrs && { attrs }), ...(content?.length && { content }) }];
    });
  };
  return pass(sent, blocks, 0);
}
