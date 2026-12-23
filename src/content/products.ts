// Everything on the products pages. All six products, with their prices, versions and pages, are made up: replace them before launch.
import type { StaticImageData } from 'next/image';
import arena from '../../public/pictures/products-arena.webp';
import claims from '../../public/pictures/products-claims.webp';
import commandBlock from '../../public/pictures/command-block.webp';
import crates from '../../public/pictures/products-crates.webp';
import desk from '../../public/pictures/desk.webp';
import lobby from '../../public/pictures/products-lobby.webp';
import shops from '../../public/pictures/products-shops.webp';
import survival from '../../public/pictures/products-survival.webp';
import type { Explore } from './explore/blocks';
import { arena as arenaPage } from './explore/arena';
import { claims as claimsPage } from './explore/claims';
import { crates as cratesPage } from './explore/crates';
import { lobby as lobbyPage } from './explore/lobby';
import { shops as shopsPage } from './explore/shops';
import { survival as survivalPage } from './explore/survival';

export type Product = {
  id: string; name: string; text: string; points: string[]; image: StaticImageData; alt: string;
  /** As shown to the buyer, currency included. */
  price: string;
  /** What the server has to run. */
  works: string;
  /** What its own page shows, from src/content/explore. */
  explore: Explore;
};
export type Category = {
  id: 'plugins' | 'server-setups'; title: string; short: string; /** The label on each buy button. */ buy: string; intro: string;
  image: StaticImageData; products: Product[];
};

export const categories: Category[] = [
  {
    id: 'plugins', title: 'Plugins', buy: 'Buy plugin', short: 'Add features to the server you already run.',
    intro: 'Each plugin adds one thing to your server and comes with its own licence.',
    image: commandBlock,
    products: [
      {
        id: 'crates', explore: cratesPage, price: '$9.99', works: 'Paper 1.20 to 1.21', name: 'Crates', text: 'Players open chests with keys and win rewards.', image: crates,
        alt: 'An open treasure chest full of gold and gems, with a golden key in front',
        points: ['Keys to give out or sell', 'Your own rewards and chances', 'An opening animation', 'See the prizes before opening'],
      },
      {
        id: 'claims', explore: claimsPage, price: '$7.99', works: 'Paper 1.20 to 1.21', name: 'Land claims', text: 'Players protect what they build from everyone else.', image: claims,
        alt: 'A small fenced home on a grass block, with a flag flying beside it',
        points: ['Claim land in a few clicks', 'Share a claim with friends', 'Limits for each rank', 'Visible borders around a claim'],
      },
      {
        id: 'shops', explore: shopsPage, price: '$12.99', works: 'Paper 1.20 to 1.21', name: 'Player shops', text: 'Players set up shops and trade with each other.', image: shops,
        alt: 'A market stall with a striped awning and goods on the counter',
        points: ['Buy and sell from a menu', 'Works while the owner is away', 'Taxes and limits you set', 'A list of every shop to browse'],
      },
    ],
  },
  {
    id: 'server-setups', title: 'Server setups', buy: 'Buy setup', short: 'A whole server, configured and ready to start.',
    intro: 'Each setup is a complete server. Upload the files to your host, start it and make it your own.',
    image: desk,
    products: [
      {
        id: 'survival', explore: survivalPage, price: '$39.99', works: 'Paper 1.21', name: 'Survival', text: 'A relaxed server where players gather, build and trade together.', image: survival,
        alt: 'A cottage with trees, a pond and a small field on a grass block',
        points: ['Spawn, homes and warps', 'Land claims and player shops', 'Player, staff and donor ranks', 'Economy and daily rewards'],
      },
      {
        id: 'lobby', explore: lobbyPage, price: '$24.99', works: 'Paper 1.21', name: 'Lobby', text: 'The first place players land, with a way into each of your game modes.', image: lobby,
        alt: 'A stone plaza with two glowing gates and a beacon in the middle',
        points: ['A portal for each server', 'Server selector menu', 'Scoreboard, tab list and chat', 'Protected from building and damage'],
      },
      {
        id: 'arena', explore: arenaPage, price: '$34.99', works: 'Paper 1.21', name: 'PvP arena', text: 'Quick fights with kits, ready for players to jump straight in.', image: arena,
        alt: 'A sand arena with stone stands, banners and two crossed swords',
        points: ['Kits to pick from a menu', 'Kill streaks and rewards', 'Leaderboards at spawn', 'Safe zone around the lobby'],
      },
    ],
  },
];
