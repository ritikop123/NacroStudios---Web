import close from '../../../public/pictures/products-shops-close.webp';
import type { Explore } from './blocks';

export const shops: Explore = {
  facts: [['Version', '1.0'], ['Licence', 'One server'], ['Also needs', 'Vault']],
  blocks: [
    { type: 'heading', text: 'What it does' },
    { type: 'text', text: 'Any player can turn a chest into a shop and set their own prices. Others buy from it even when the owner is offline.' },
    { type: 'picture', image: close, alt: 'A market stall with crates of coloured goods on the counter', caption: 'Shops show what they sell and what it costs.' },
    { type: 'heading', text: 'How players open a shop' },
    { type: 'steps', items: ['They put the items to sell in a chest.', 'They click it with the item in hand and type a price.', 'The shop opens, and the money goes to their balance.'] },
    { type: 'heading', text: 'Finding the best price' },
    { type: 'text', text: 'One menu lists every shop on the server. Players search for an item, sort by price and teleport to the shop.' },
    { type: 'heading', text: 'Commands' },
    { type: 'table', head: ['Command', 'What it does'], rows: [['/shops', 'Opens the list of every shop'], ['/shop sell <price>', 'Sells the item in hand from a chest'], ['/shop buy <price>', 'Buys that item from other players'], ['/shop history', 'Shows the latest sales']] },
    { type: 'heading', text: 'Settings' },
    { type: 'code', name: 'shops.yml', text: 'tax: 5            # percent of each sale\nmax-shops:\n  default: 3\n  vip: 10\nteleport-to-shop: true' },
  ],
};
