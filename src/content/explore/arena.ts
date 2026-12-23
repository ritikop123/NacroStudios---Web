import close from '../../../public/pictures/products-arena-close.webp';
import type { Explore } from './blocks';

export const arena: Explore = {
  facts: [['Version', '1.0'], ['Licence', 'One server'], ['Memory', '4 GB or more']],
  blocks: [
    { type: 'heading', text: 'What you get' },
    { type: 'text', text: 'A server made for quick fights. Players pick a kit, drop into the arena and are back in the fight seconds after they lose.' },
    { type: 'picture', image: close, alt: 'Two crossed swords in a sand arena with stone stands', caption: 'The arena resets itself, so it always looks new.' },
    { type: 'heading', text: 'Kits' },
    { type: 'table', head: ['Kit', 'How it plays'], rows: [['Knight', 'Strong armour and a sword'], ['Archer', 'Bow, light armour and speed'], ['Tank', 'The most health, but slow'], ['Alchemist', 'Potions to heal and weaken']] },
    { type: 'heading', text: 'Rewards' },
    { type: 'list', items: ['Coins for every win, with more for a streak', 'New kits and trails to spend them on', 'Leaderboards at spawn for wins and streaks'] },
    { type: 'heading', text: 'Setting it up' },
    { type: 'steps', items: ['Upload the files to your host.', 'Add your licence and start the server.', 'Join and change the kits from the menu.'] },
  ],
};
