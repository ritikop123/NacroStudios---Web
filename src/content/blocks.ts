// The building blocks of a product's own page. A page is a list of these, in any order and as many as you like.
// Admins put them together in the dashboard (src/components/admin/BlockEditor.tsx).

/** A picture the site can show: one from public/pictures, or one uploaded by an admin at /media/<id>. */
export type Photo = { src: string; width: number; height: number };
export type Picture = { image: Photo; alt: string; caption?: string };
export type Block =
  /** Starts a new topic. */
  | { type: 'heading'; text: string }
  | { type: 'text'; text: string }
  | { type: 'list'; items: string[] }
  /** Numbered, for things done in order. */
  | { type: 'steps'; items: string[] }
  | ({ type: 'picture' } & Picture)
  /** Several pictures side by side. */
  | { type: 'pictures'; items: Picture[] }
  /** Any YouTube link as `link`. Without one the page shows where the video will go. */
  | { type: 'video'; title: string; link?: string }
  /** Two columns, such as commands and what they do. */
  | { type: 'table'; head: [string, string]; rows: [string, string][] }
  /** A piece of a config file. */
  | { type: 'code'; name: string; text: string };

/** A short name, then its value, for the box beside the content. */
export type Fact = [string, string];
