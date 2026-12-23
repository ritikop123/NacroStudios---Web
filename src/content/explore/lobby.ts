import close from '../../../public/pictures/products-lobby-close.webp';
import type { Explore } from './blocks';

export const lobby: Explore = {
  facts: [['Version', '1.0'], ['Licence', 'One server'], ['Memory', '2 GB or more']],
  blocks: [
    { type: 'heading', text: 'What you get' },
    { type: 'text', text: 'A finished lobby for a network with more than one server. Players land here first and choose where to go.' },
    { type: 'picture', image: close, alt: 'Two glowing gates and a beacon on a stone plaza', caption: 'Each gate leads to one of your servers.' },
    { type: 'heading', text: 'Choosing a server' },
    { type: 'text', text: 'Players walk through a gate or open the menu from the compass in their hand. Both show how many players are online on each server.' },
    { type: 'heading', text: 'What’s inside' },
    { type: 'list', items: ['Gates and a compass menu', 'Scoreboard, tab list and chat in one style', 'Double jump and player hiding', 'No damage, hunger or block breaking'] },
    { type: 'heading', text: 'Setting it up' },
    { type: 'steps', items: ['Upload the files to your host.', 'Add your licence and start the server.', 'Connect it to your proxy and name each gate after a server.'] },
    { type: 'code', name: 'gates.yml', text: 'left:\n  server: survival\n  name: "Survival"\nright:\n  server: arena\n  name: "PvP Arena"' },
  ],
};
