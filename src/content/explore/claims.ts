import close from '../../../public/pictures/products-claims-close.webp';
import type { Explore } from './blocks';

export const claims: Explore = {
  facts: [['Version', '1.0'], ['Licence', 'One server'], ['Also needs', 'Nothing else']],
  blocks: [
    { type: 'heading', text: 'What it does' },
    { type: 'text', text: 'Players mark the land they live on, and nobody else can break, build or open chests there. You spend less time on griefing reports.' },
    { type: 'picture', image: close, alt: 'A small home inside a fence, with a flag flying over it', caption: 'Inside the border, only the owner and their friends can build.' },
    { type: 'heading', text: 'How players claim land' },
    { type: 'steps', items: ['They take the claim tool with one command.', 'They click two corners, and the border lights up.', 'They confirm, and the land is protected straight away.'] },
    { type: 'heading', text: 'Sharing a claim' },
    { type: 'text', text: 'Owners choose what each friend may do.' },
    { type: 'list', items: ['Visit: use doors and buttons', 'Build: place and break blocks', 'Manage: open chests and invite others'] },
    { type: 'heading', text: 'Commands' },
    { type: 'table', head: ['Command', 'What it does'], rows: [['/claim', 'Gives the claim tool'], ['/claim trust <player>', 'Shares the claim with a friend'], ['/claim list', 'Shows every claim the player owns'], ['/claim remove', 'Removes the claim they stand in']] },
    { type: 'heading', text: 'Limits for each rank' },
    { type: 'code', name: 'claims.yml', text: 'limits:\n  default:\n    claims: 2\n    blocks: 2500\n  vip:\n    claims: 5\n    blocks: 10000' },
  ],
};
