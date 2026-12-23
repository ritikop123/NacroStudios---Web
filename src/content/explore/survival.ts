import close from '../../../public/pictures/products-survival-close.webp';
import type { Explore } from './blocks';

export const survival: Explore = {
  facts: [['Version', '1.0'], ['Licence', 'One server'], ['Memory', '6 GB or more']],
  blocks: [
    { type: 'heading', text: 'What you get' },
    { type: 'text', text: 'A complete survival server with a spawn, an economy and everything set up to work together. Change the name and you can open it to players.' },
    { type: 'picture', image: close, alt: 'A cottage with trees, a pond and a small field', caption: 'Players start at spawn, then head out and claim their own land.' },
    { type: 'heading', text: 'Take a tour' },
    { type: 'video', title: 'A walk through the survival setup' },
    { type: 'heading', text: 'What’s inside' },
    { type: 'list', items: ['Spawn with warps, a shop area and crates', 'Homes, teleport requests and random teleport', 'Land claims and player shops', 'Daily rewards, playtime rewards and voting', 'Chat, tab list and scoreboard in one style'] },
    { type: 'heading', text: 'Ranks' },
    { type: 'table', head: ['Rank', 'What it can do'], rows: [['Player', '2 homes, 2 claims, 3 shops'], ['VIP', '5 homes, 5 claims, 10 shops, coloured chat'], ['Moderator', 'Kick, mute and check reports'], ['Admin', 'Everything']] },
    { type: 'heading', text: 'Setting it up' },
    { type: 'steps', items: ['Upload the files to your host.', 'Add your licence and start the server.', 'Join, make yourself admin and change the server name.'] },
  ],
};
