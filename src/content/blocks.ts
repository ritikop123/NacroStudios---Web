// What a product's own page is made of. Admins write it in the dashboard (src/components/admin/RichEditor.tsx),
// src/lib/description.ts checks it, and src/components/Blocks.tsx shows it.

/** A picture the site can show: one from public/pictures, or one uploaded by an admin at /media/<id>. */
export type Photo = { src: string; width: number; height: number };
/** One of the pictures above the description. */
export type Shot = { image: Photo; alt: string };

export type Mark = { type: string; attrs?: Record<string, unknown> };
/**
 * A piece of the description, in the format of the editor (Tiptap): heading, paragraph, bulletList, orderedList, listItem,
 * blockquote, callout, spoiler, codeBlock, table, tableRow, tableHeader, tableCell, picture, pictures, video,
 * horizontalRule, hardBreak and text.
 */
export type Block = { type: string; attrs?: Record<string, unknown>; content?: Block[]; text?: string; marks?: Mark[] };

/** The text colours the editor offers. All of them are easy to read on both page backgrounds. */
export const colours = [
  { name: 'Orange', value: '#ffa676' },
  { name: 'Green', value: '#7fe0ca' },
  { name: 'Yellow', value: '#f7d774' },
  { name: 'Red', value: '#ffb3a3' },
];

/** A short name, then its value, for the box beside the content. */
export type Fact = [string, string];
