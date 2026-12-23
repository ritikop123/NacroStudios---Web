import close from '../../../public/pictures/products-crates-close.webp';
import type { Explore } from './blocks';

export const crates: Explore = {
  facts: [['Version', '1.0'], ['Licence', 'One server'], ['Also needs', 'Nothing else']],
  blocks: [
    { type: 'heading', text: 'What it does' },
    { type: 'text', text: 'Crates adds treasure chests to your spawn. Players earn or buy a key, use it on a chest and win one of the prizes you picked.' },
    { type: 'text', text: 'It gives players a reason to vote, log in every day and come back for the next key.' },
    { type: 'picture', image: close, alt: 'A close view into an open chest filled with gold and three gems', caption: 'Every crate has its own prizes, name and look.' },
    { type: 'heading', text: 'Watch it work' },
    { type: 'video', title: 'Opening a crate, from key to prize' },
    { type: 'heading', text: 'How players use it' },
    { type: 'steps', items: ['They get a key from voting, a rank, an event or your store.', 'They left-click a crate to see every prize and its chance.', 'They right-click with the key, and the crate opens and picks a prize.', 'The prize goes to their inventory, and rare ones are announced in chat.'] },
    { type: 'heading', text: 'Commands' },
    { type: 'table', head: ['Command', 'What it does'], rows: [['/crate create <name>', 'Makes a new crate from the chest you look at'], ['/crate edit <name>', 'Opens the menu for its prizes and chances'], ['/crate key <player> <name>', 'Gives a player one key'], ['/crate keyall <name>', 'Gives everyone online a key']] },
    { type: 'heading', text: 'Settings' },
    { type: 'text', text: 'You can do everything in the menu, or edit the file and reload it without a restart.' },
    { type: 'code', name: 'crates.yml', text: 'vote:\n  name: "Vote Crate"\n  animation: spin\n  announce-below: 5   # percent\n  prizes:\n    diamonds:\n      item: DIAMOND\n      amount: 8\n      chance: 20' },
  ],
};
