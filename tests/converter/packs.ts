// Small packs made up for the tests.
import { strToU8, zipSync } from 'fflate';
import type { Unrar } from '@/lib/converter/archive';
import { Project } from '@/lib/converter/project';

export const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
export type Files = Record<string, string | object | Uint8Array>;
export const zip = (files: Files) => zipSync(Object.fromEntries(Object.entries(files).map(([path, content]) =>
  [path, content instanceof Uint8Array ? content : strToU8(typeof content === 'string' ? content : JSON.stringify(content))]))) as Uint8Array<ArrayBuffer>;

export const noRar: Unrar = () => { throw new Error('no RAR here'); };
export const open = (files: Files | Uint8Array<ArrayBuffer>, name = 'My Pack.zip') => Project.open(files instanceof Uint8Array ? files : zip(files), name, noRar);

const element = { from: [0, 0, 0], to: [16, 16, 1], faces: { north: { uv: [0, 0, 16, 16], texture: '#0' }, south: { texture: '#0' } } };
export const model = (texture: string, more: object = {}) => ({ texture_size: [32, 32], textures: { 0: texture, particle: texture }, elements: [element], ...more });

/** Shaped like the Asura pack: 7 models and 7 textures in an extra folder, without configs. */
export const asuraNames = ['asura_card_coin', 'asura_circle_coin', 'asura_emerald_coin', 'asura_square_coin', 'asura_sword', 'asura_triangle_coin', 'asura_wings'];
export const asura: Files = Object.fromEntries(asuraNames.flatMap((name) => [
  [`Asura/assets/asura/models/${name}.json`, model(`asura:${name}`, { display: { head: { scale: [0, 0, 0] } } })],
  [`Asura/assets/asura/textures/${name}.png`, png],
]));

/** One sword, one piece of furniture and one shaped recipe. */
export const nexo: Files = {
  'Ruby Set/Nexo/items/ruby.yml': `
ruby_sword:
  itemname: <red>Ruby Sword
  material: DIAMOND_SWORD
  Pack:
    parent_model: item/handheld
    texture: nexo:item/ruby_sword
  Components:
    use_remainder:
      nexo_item: ruby_chair
ruby_chair:
  itemname: "Ruby Chair"
  material: PAPER
  shiny_new_option: yes
  Pack:
    model: nexo:item/ruby_chair
  Mechanics:
    furniture:
      hitbox:
        barriers:
        - 0,0,0
      evolution:
        next_stage: ruby_sword
      drop:
        silktouch: false
        loots:
        - nexo_item: ruby_chair
          probability: 1.0
`,
  'Ruby Set/Nexo/recipes/shaped/ruby.yml': `
ruby_sword_recipe:
  result:
    nexo_item: ruby_sword
    amount: 1
  shape:
  - _Y_
  - _Y_
  - _N_
  ingredients:
    Y:
      nexo_item: ruby_chair
    N:
      minecraft_type: STICK
`,
  'Ruby Set/Nexo/glyphs/ruby.yml': 'ruby_icon:\n  texture: nexo:font/ruby\n  ascent: 8\n  height: 9\n  char: ꐀ\n',
  'Ruby Set/Nexo/settings.yml': 'Plugin:\n  language: english\n',
  'Ruby Set/Nexo/pack/assets/nexo/models/item/ruby_chair.json': model('nexo:item/ruby_chair'),
  'Ruby Set/Nexo/pack/assets/nexo/textures/item/ruby_chair.png': png,
  'Ruby Set/Nexo/pack/assets/nexo/textures/item/ruby_sword.png': png,
  'Ruby Set/Nexo/pack/assets/nexo/textures/font/ruby.png': png,
};
