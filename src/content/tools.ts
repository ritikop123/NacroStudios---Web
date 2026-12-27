// The free tools and their words. A new tool gets an entry here and a page in src/app/tools.
import type { Kind, PackType, Problem } from '@/lib/converter/types';

export const tools = [
  {
    href: '/tools/pack-converter', title: 'Pack Converter',
    text: 'Turn your ItemsAdder, Nexo, CraftEngine or Oraxen pack into one for our plugin, NacroPacks.',
    action: 'Convert a pack',
  },
];

export const converter = {
  intro: 'Turn your ItemsAdder, Nexo, CraftEngine or Oraxen pack into a NacroPacks pack. It’s easy: drop it in, check the items and download.',
  privacy: 'Your pack never leaves your device. Everything happens in this browser, and nothing is uploaded, not even the file name.',
  drop: 'Drop your pack here',
  over: 'Let go to open it',
  choose: 'Choose a file',
  limits: 'A .zip or .rar with up to 25,000 files, 600 MB unpacked.',
  reading: 'Opening your pack…',
  rights: 'I have the right to use this pack.',
};

export const supported = [
  { title: 'Nexo packs', text: 'Items, furniture, blocks, glyphs and recipes move over with their settings.' },
  { title: 'Oraxen packs', text: 'Items, armor, hats, furniture, blocks, emojis and recipes are rewritten for NacroPacks. The report lists what still needs a look.' },
  { title: 'ItemsAdder packs', text: 'Items, armor, hats, furniture, blocks, font images and recipes are rewritten for NacroPacks. The report lists every setting that has no match.' },
  { title: 'CraftEngine packs', text: 'Items, armor, hats, furniture, simple blocks, images and recipes are rewritten for NacroPacks, with their templates filled in.' },
  { title: 'Packs with only models', text: 'Every model becomes an item. You choose which ones are tools, furniture or worn on the back.' },
  { title: 'Emoji packs', text: 'Made for Nexo, ItemsAdder, Oraxen or CraftEngine. You see every emoji, choose what players type for it, and decide if everyone can use them.' },
  { title: 'Escape menu packs', text: 'Custom Esc screens made for Nexo, ItemsAdder or Oraxen, or as a plain resource pack. The pictures and texts are set up the way NacroPacks needs them.' },
  { title: 'Tooltip packs', text: 'Custom boxes around an item’s name and lore. Every tooltip gets an item to try it on, and packs with items and tooltips let you choose one for each item.' },
];

export const packTypes: Record<PackType, string> = { nexo: 'Nexo pack', oraxen: 'Oraxen pack', craftengine: 'CraftEngine pack', itemsadder: 'ItemsAdder pack', models: 'Pack with only models', tooltips: 'Tooltip pack', menus: 'Escape menu pack' };
export const kinds: Record<Kind, string> = { item: 'Item', tool: 'Tool', back: 'Worn on back', elytra: 'Elytra', furniture: 'Furniture', block: 'Block', armor: 'Armor', template: 'Template' };

export const problems: Record<Problem, string> = {
  notArchive: 'This isn’t a zip file, or it’s damaged. Download the pack again and drop in the .zip.',
  sevenZip: 'We can’t open .7z files. Unpack it, zip the folder, and drop that in.',
  encrypted: 'This pack is locked with a password. Unpack it with the password, zip the folder again, and drop that in.',
  corrupted: 'This file is damaged and can’t be read. Download the pack again and try once more.',
  tooMany: 'This pack has more than 25,000 files, which is too many to convert here.',
  tooBig: 'This pack is larger than 600 MB when unpacked, which is too big to convert here.',
  unsupported: 'We couldn’t find any items in this file. It needs Nexo, Oraxen, ItemsAdder or CraftEngine item configs, or an assets folder with models, textures, tooltips or an escape menu.',
  empty: 'This file is empty.',
};
export const crashed = 'Something went wrong while reading this pack. It may be too big for this device, or have something in it we didn’t expect.';
