// Everything on the products page. The products are examples until the real ones are known.
import type { StaticImageData } from 'next/image';
import arena from '../../public/pictures/products-arena.webp';
import claims from '../../public/pictures/products-claims.webp';
import commandBlock from '../../public/pictures/command-block.webp';
import crates from '../../public/pictures/products-crates.webp';
import desk from '../../public/pictures/desk.webp';
import lobby from '../../public/pictures/products-lobby.webp';
import shops from '../../public/pictures/products-shops.webp';
import survival from '../../public/pictures/products-survival.webp';

export type Product = {
  id: string; name: string; text: string; points: string[]; image: StaticImageData; alt: string;
  /** As shown to the buyer, currency included. Left out, no price is shown. */
  price?: string;
};
export type Category = {
  id: 'plugins' | 'server-setups'; title: string; short: string; intro: string;
  /** Says that the products below are examples. Remove it once they are real. */
  example?: string;
  image: StaticImageData; products: Product[];
};

export const categories: Category[] = [
  {
    id: 'plugins', title: 'Plugins', short: 'Add features to the server you already run.',
    intro: 'Each plugin adds one thing to your server and comes with its own licence.',
    example: 'For example, a plugin can add one of these. Our plugins and prices are coming soon.',
    image: commandBlock,
    products: [
      {
        id: 'crates', name: 'Crates', text: 'Players open chests with keys and win rewards.', image: crates,
        alt: 'An open treasure chest full of gold and gems, with a golden key in front',
        points: ['Keys to give out or sell', 'Your own rewards and chances', 'An opening animation', 'See the prizes before opening'],
      },
      {
        id: 'claims', name: 'Land claims', text: 'Players protect what they build from everyone else.', image: claims,
        alt: 'A small fenced home on a grass block, with a flag flying beside it',
        points: ['Claim land in a few clicks', 'Share a claim with friends', 'Limits for each rank', 'Visible borders around a claim'],
      },
      {
        id: 'shops', name: 'Player shops', text: 'Players set up shops and trade with each other.', image: shops,
        alt: 'A market stall with a striped awning and goods on the counter',
        points: ['Buy and sell from a menu', 'Works while the owner is away', 'Taxes and limits you set', 'A list of every shop to browse'],
      },
    ],
  },
  {
    id: 'server-setups', title: 'Server setups', short: 'A whole server, configured and ready to start.',
    intro: 'Each setup is a complete server. Upload the files to your host, start it and make it your own.',
    example: 'For example, your server could be one of these. Our setups and prices are coming soon.',
    image: desk,
    products: [
      {
        id: 'survival', name: 'Survival', text: 'A relaxed server where players gather, build and trade together.', image: survival,
        alt: 'A cottage with trees, a pond and a small field on a grass block',
        points: ['Spawn, homes and warps', 'Land claims and player shops', 'Player, staff and donor ranks', 'Economy and daily rewards'],
      },
      {
        id: 'lobby', name: 'Lobby', text: 'The first place players land, with a way into each of your game modes.', image: lobby,
        alt: 'A stone plaza with two glowing gates and a beacon in the middle',
        points: ['A portal for each server', 'Server selector menu', 'Scoreboard, tab list and chat', 'Protected from building and damage'],
      },
      {
        id: 'arena', name: 'PvP arena', text: 'Quick fights with kits, ready for players to jump straight in.', image: arena,
        alt: 'A sand arena with stone stands, banners and two crossed swords',
        points: ['Kits to pick from a menu', 'Kill streaks and rewards', 'Leaderboards at spawn', 'Safe zone around the lobby'],
      },
    ],
  },
];
