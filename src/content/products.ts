// The categories of the shop. The products in them are in the database, where admins edit them at /admin/products.
import type { StaticImageData } from 'next/image';
import commandBlock from '../../public/pictures/command-block.webp';
import desk from '../../public/pictures/desk.webp';

export type Category = {
  id: 'plugins' | 'server-setups'; title: string; /** What one of them is called. */ one: string; short: string;
  /** The label on each buy button. */ buy: string; intro: string; image: StaticImageData;
};

/** Instead of `buy` on a product that costs nothing. */
export const freeLabel = 'Get it free';

export const categories: Category[] = [
  {
    id: 'plugins', title: 'Plugins', one: 'plugin', buy: 'Buy plugin', short: 'Add features to the server you already run.',
    intro: 'Each plugin adds one thing to your server and comes with its own licence.',
    image: commandBlock,
  },
  {
    id: 'server-setups', title: 'Server setups', one: 'server setup', buy: 'Buy setup', short: 'A whole server, configured and ready to start.',
    intro: 'Each setup is a complete server. Upload the files to your host, start it and make it your own.',
    image: desk,
  },
];
