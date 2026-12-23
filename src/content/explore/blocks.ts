// The building blocks of a product's own page. A page is a list of these, in any order and as many as you like.
import type { StaticImageData } from 'next/image';

export type Picture = { image: StaticImageData; alt: string; caption?: string };
export type Block =
  /** Starts a new topic. It also appears in the row of topics at the top. */
  | { type: 'heading'; text: string }
  | { type: 'text'; text: string }
  | { type: 'list'; items: string[] }
  /** Numbered, for things done in order. */
  | { type: 'steps'; items: string[] }
  | ({ type: 'picture' } & Picture)
  /** Several pictures side by side. */
  | { type: 'pictures'; items: Picture[] }
  /** Paste any YouTube link as `link`. Without one the page shows where the video will go. */
  | { type: 'video'; title: string; link?: string }
  /** Two columns, such as commands and what they do. */
  | { type: 'table'; head: [string, string]; rows: [string, string][] }
  /** A piece of a config file. */
  | { type: 'code'; name: string; text: string };

export type Explore = {
  /** The box beside the content: a short name, then its value. */
  facts: [string, string][];
  blocks: Block[];
};
