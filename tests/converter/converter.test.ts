import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { maxFiles, safePath } from '@/lib/converter/archive';
import { cleanId, fixIds, guessMaterial, idProblems, prefixIds, titled, withKind, withMaterial, wornOnBack } from '@/lib/converter/ids';
import type { Project } from '@/lib/converter/project';
import type { Level, Report, Row } from '@/lib/converter/types';
import { readYaml, writeYaml } from '@/lib/converter/yaml';
import { asura, asuraNames, type Files, model, nexo, open, png, zip } from './packs';

const build = (project: Project, rows: Row[] = project.analysis().rows, name = project.name) => {
  const { parts, report, fileName } = project.build(rows, name);
  const bytes = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) { bytes.set(part, at); at += part.length; }
  const files = unzipSync(bytes);
  const text = (path: string) => strFromU8(files[path]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { paths: Object.keys(files).sort(), files, text, yaml: (path: string): any => Object.fromEntries(readYaml(text(path))), report, fileName };
};
const found = (report: Report, level: Level) => report.findings.filter((finding) => finding.level === level);
const problem = (files: Files | Uint8Array<ArrayBuffer>) => open(files).then(() => 'opened', (error) => error.problem);

describe('detection', () => {
  it('knows a Nexo pack, also inside another folder', async () => expect((await open(nexo)).type).toBe('nexo'));
  it('knows Nexo by nexo_item alone', async () => {
    expect((await open({ 'a/recipes/shapeless/x.yml': 'x:\n  result: { nexo_item: y }\n  ingredients: { A: { minecraft_type: DIRT } }\n' })).type).toBe('nexo');
  });
  it('knows a pack with only models', async () => expect((await open(asura)).type).toBe('models'));
  it('knows Oraxen by its options or its folder', async () => {
    const assets = { 'assets/a/models/b.json': model('a:b') };
    expect((await open({ ...assets, 'items/a.yml': 'a:\n  material: PAPER\n  Mechanics:\n    furniture:\n      drop:\n        loots:\n        - oraxen_item: a\n' })).type).toBe('oraxen');
    expect((await open({ ...assets, 'Oraxen/items/a.yml': 'a:\n  material: PAPER\n  Pack:\n    model: a:b\n' })).type).toBe('oraxen');
    expect((await open({ ...assets, 'contents/a/configs/a.yml': 'info:\n  namespace: a\nitems:\n  b:\n    display_name: B\n' })).type).toBe('itemsadder');
  });
  it('refuses other files', async () => {
    expect(await problem({ 'notes.txt': 'hello' })).toBe('unsupported');
    expect(await problem({ 'config.yml': 'a: 1\n' })).toBe('unsupported');
    expect(await problem(new Uint8Array(200))).toBe('notArchive');
  });
  it('opens a pack that is zipped twice', async () => {
    const project = await open({ 'Read me.txt': 'hi', 'Asura.zip': zip(asura) });
    expect(project.analysis().rows).toHaveLength(7);
    expect(project.name).toBe('Asura');
  });
  it('opens the packs in external_packs of a Nexo pack', async () => {
    const { 'Ruby Set/Nexo/pack/assets/nexo/models/item/ruby_chair.json': chair, ...rest } = nexo;
    const project = await open({ ...rest, 'Ruby Set/Nexo/pack/external_packs/Chair.zip': zip({ 'assets/nexo/models/item/ruby_chair.json': chair }) });
    expect(found(project.analysis().report, 'missing')).toEqual([]);
  });
});

describe('an Oraxen pack', () => {
  const files: Files = {
    'items/gems.yml': `
ruby_chestplate:
  displayname: '&cRuby Chestplate'
  material: LEATHER_CHESTPLATE
  color: 100, 116, 122
  Pack: { generate_model: true, parent_model: item/generated, textures: [ gems/ruby, gems/ruby ] }
bow:
  displayname: <white>Bow
  material: BOW
  Pack: { generate_model: false, model: gems/bow, pulling_models: [ gems/bow, gems/bow ] }
  AttributeModifiers: [ { attribute: MAX_HEALTH, amount: 2, name: old, uuid: 1-2 } ]
  Mechanics: { durability: { value: 300 } }
gem_hat: { displayname: Hat, material: PAPER, Pack: { model: gems/bow }, Mechanics: { hat: { enabled: true } } }
gem_wing: { displayname: Wing, material: PAPER, Pack: { model: gems/bow } }
chest:
  material: PAPER
  Pack: { generate_model: false, model: gems/bow }
  Mechanics:
    furniture: { limited_placing: { roof: false, floor: true, wall: false }, barrier: true, type: ITEM_FRAME, light: 9, seat: { height: 0.9 }, drop: { silktouch: false, loots: [ { oraxen_item: chest, probability: 1 } ] } }
lamp:
  material: PAPER
  Pack: { generate_model: true, parent_model: item/generated, textures: [ gems/ruby.png ], model: lamp }
  Mechanics:
    furniture: { type: DISPLAY_ENTITY, display_entity_properties: { display_transform: NONE, scale: { x: 2, y: 2 } }, barriers: [ origin, { x: 0, y: 1, z: 0 } ] }
ore:
  material: PAPER
  Pack: { generate_model: true, parent_model: block/cube_all, textures: [ gems/ruby ] }
  Mechanics: { noteblock: { custom_variation: 3, hardness: 4, drop: { best_tools: [ PICKAXE, AXE ], loots: [ { oraxen_item: ore } ] } } }
`,
    'recipes/shaped.yml': 'bow:\n  result: { oraxen_item: bow }\n  shape: [ R__ ]\n  ingredients: { R: { oraxen_item: ore } }\n',
    'glyphs/a.yml': 'ruby: { texture: gems/ruby, ascent: 8, height: 8 }\nmenu: { texture: required/menu, ascent: 8, height: 8 }\n',
    'pack/models/gems/bow.json': model('gems/ruby'),
    'pack/textures/required/menu.png': png,
    ...Object.fromEntries(['ruby', 'ruby_armor_layer_1', 'ruby_armor_layer_2'].map((name) => [`pack/textures/gems/${name}.png`, png])),
  };
  const convert = async () => { const project = await open(files, 'items.zip'); return { rows: project.analysis().rows, out: build(project) }; };

  it('rewrites items, and finds armor by its name', async () => {
    const { rows, out } = await convert();
    expect(rows.map(({ kind }) => kind)).toEqual(['armor', 'item', 'armor', 'back', 'furniture', 'furniture', 'block']);
    // The zip is only called "items", so the config gives the pack its name.
    const items = out.yaml('items/gems.yml');
    expect(items.ruby_chestplate).toEqual({
      itemname: '<red>Ruby Chestplate', material: 'LEATHER_CHESTPLATE', Pack: { parent_model: 'item/generated', textures: ['gems/ruby', 'gems/ruby'] },
      CustomArmor: { id: 'ruby', layer1: 'minecraft:gems/ruby_armor_layer_1', layer2: 'minecraft:gems/ruby_armor_layer_2' },
    });
    expect(items.bow).toEqual({
      itemname: '<white>Bow', material: 'BOW', Pack: { model: 'gems/bow', pulling_models: ['gems/bow', 'gems/bow'] },
      AttributeModifiers: [{ attribute: 'MAX_HEALTH', amount: 2 }], Components: { max_damage: 300 },
    });
    expect(items.gem_hat).toEqual({ itemname: 'Hat', material: 'PAPER', Pack: { model: 'gems/bow' }, Components: { equippable: { slot: 'HEAD' } } });
    expect(items.gem_wing.Pack).toEqual({ model: 'gems:worn/gem_wing' });
    expect(out.paths).toContain('pack/external_packs/gems/assets/minecraft/models/gems/bow.json');
    expect(out.paths.join()).not.toContain('required');
    expect(found(out.report, 'missing')).toEqual([]);
  });
  it('rewrites furniture, blocks, recipes and images', async () => {
    const { out } = await convert();
    const items = out.yaml('items/gems.yml');
    expect(items.chest.Mechanics.furniture).toEqual({
      limited_placing: { roof: false, floor: true, wall: false }, properties: { display_transform: 'FIXED' }, hitbox: { barriers: ['0,0,0'] },
      lights: { lights: ['0,0,0 9'] }, seats: ['0,0.3,0'], drop: { silktouch: false, loots: [{ nacro_item: 'chest', probability: 1 }] },
    });
    expect(items.lamp.Pack.model).toBeUndefined();
    expect(items.lamp.Mechanics.furniture).toEqual({ properties: { display_transform: 'NONE', scale: '2,2,1' }, hitbox: { barriers: ['0,0,0', '0,1,0'] } });
    expect(items.ore.Mechanics).toEqual({ custom_block: { type: 'NOTEBLOCK', hardness: 4, drop: { best_tool: 'PICKAXE', loots: [{ nacro_item: 'ore' }] } } });
    expect(out.yaml('recipes/shaped/gems.yml').bow).toMatchObject({ result: { nacro_item: 'bow' }, ingredients: { R: { nacro_item: 'ore' } } });
    expect(Object.keys(out.yaml('glyphs/gems.yml'))).toEqual(['ruby']);
    for (const path of out.paths) if (path.endsWith('.yml')) expect(out.text(path)).not.toContain('oraxen');
  });
});

describe('a CraftEngine pack', () => {
  const files: Files = {
    'resources/gems/pack.yml': 'author: me\nnamespace: gems\n',
    'resources/gems/configuration/items.yml': `
templates#models:
  gems:bow:
    type: minecraft:condition
    property: minecraft:using_item
    on-false: { type: minecraft:model, path: '\${bow}' }
    on-true:
      type: minecraft:range_dispatch
      property: minecraft:use_duration
      entries: [ { threshold: 0.9, model: '\${bow}_2' }, { threshold: 0.65, model: { type: minecraft:model, path: '\${bow}_1' } } ]
      fallback: { type: minecraft:model, path: '\${bow}_0' }
  gems:base: { material: '\${kind:-paper}', data: { lore: [ <gray>Shiny ] } }
  gems:loop: { a: { template: gems:loop }, b: { template: gems:loop } }
items#one:
  gems:ruby_chestplate:
    material: NETHERITE_CHESTPLATE
    data: { item-name: <!i><red>Chestplate }
    settings: { equipment: { asset-id: gems:ruby, slot: chest } }
    texture: gems:ruby
  gems:bow:
    template: gems:base
    arguments: { kind: bow }
    data: { item_name: '<!i><lang:item.bow>', components: { minecraft:max_damage: 300 }, attribute_modifiers: [ { type: attack_damage, amount: 4, slot: mainhand, operation: add_value } ] }
    model: { template: gems:bow, arguments: { bow: gems:item/bow } }
  gems:hat: { data: { equippable: { slot: head } }, model: gems:item/bow, events: [ { on: right_click } ] }
  gems:wing: { model: gems:item/bow }
  $$>=1.21.4:
    gems:gem: { model: { path: gems:item/gem, generation: { parent: item/generated, textures: { layer0: gems:ruby }, display: { head: { scale: '2,2,2' } } } } }
  $$<1.21.4:
    gems:old: { model: gems:item/bow }
  gems:loop: { template: gems:loop }
items#two:
  gems:chair:
    model: gems:item/bow
    behavior:
      type: furniture_item
      rules: { ground: { rotation: four } }
      furniture:
        settings: { item: gems:chair, sounds: { break: minecraft:block.wood.break } }
        variants:
          ground:
            elements: [ { item: gems:chair_model, display_transform: none, position: '0.5,0,0', translation: '0,0.5,0' } ]
            hitboxes: [ { type: interaction, position: '0,0,0', width: 0.7, height: 1.2, seats: [ '0,0,-0.1 0' ] }, { type: shulker, direction: east, peek: 100 } ]
        loot: { template: default:loot_table/furniture, arguments: { item: gems:chair } }
  gems:chair_model: { model: gems:item/bow }
  gems:ore: { model: gems:block/ore, behavior: { type: block_item, block: gems:ore } }
blocks:
  gems:ore:
    settings: { template: default:settings/ore, overrides: { luminance: 7 } }
    state: { auto-state: solid, texture: gems:block/ore }
    loot: { template: default:loot_table/self }
equipments:
  gems:ruby: { type: component, humanoid: gems:ruby_1, humanoid-leggings: gems:ruby_2 }
images:
  gems:star: { file: gems:ruby.png, height: 9, ascent: 7 }
emoji:
  gems:star: { image: gems:star, keywords: [ ':star:' ] }
recipes:
  gems:chair: { type: shaped, pattern: [ A A, AAA ], ingredients: { A: gems:gem }, result: { id: gems:chair, count: 2 } }
  gems:gem: { type: smelting, time: 100, ingredient: gems:ore, result: { id: gems:gem } }
lang: { en_us: { item.bow: Ruby Bow } }
categories: { gems:all: { icon: gems:gem } }
`,
    ...Object.fromEntries(['bow', 'bow_0', 'bow_1', 'bow_2'].map((name) => [`resources/gems/resourcepack/assets/gems/models/item/${name}.json`, model('gems:ruby')])),
    ...Object.fromEntries(['ruby', 'block/ore', 'entity/equipment/humanoid/ruby_1', 'entity/equipment/humanoid_leggings/ruby_2'].map((name) => [`resources/gems/resourcepack/assets/gems/textures/${name}.png`, png])),
  };
  const convert = async () => { const project = await open(files, 'resources.zip'); return { project, out: build(project) }; };

  it('fills in templates and rewrites the items', async () => {
    const { project, out } = await convert();
    expect([project.type, project.name]).toEqual(['craftengine', 'gems']);
    const items = out.yaml('items/gems.yml');
    expect(Object.keys(items)).toEqual(['ruby_chestplate', 'bow', 'hat', 'wing', 'gem', 'chair', 'chair_model', 'ore']);
    expect(items.ruby_chestplate).toEqual({
      itemname: '<red>Chestplate', material: 'NETHERITE_CHESTPLATE', Pack: { parent_model: 'item/generated', texture: 'gems:ruby' },
      CustomArmor: { id: 'ruby', layer1: 'gems:entity/equipment/humanoid/ruby_1', layer2: 'gems:entity/equipment/humanoid_leggings/ruby_2' },
    });
    expect(items.bow).toEqual({
      itemname: 'Ruby Bow', material: 'BOW', lore: ['<gray>Shiny'], Pack: { model: 'gems:item/bow', pulling_models: ['gems:item/bow_0', 'gems:item/bow_1', 'gems:item/bow_2'] },
      AttributeModifiers: [{ attribute: 'ATTACK_DAMAGE', amount: 4, operation: 'ADD_NUMBER', slot: 'MAINHAND' }], Components: { max_damage: 300 },
    });
    expect(items.hat.Components).toEqual({ equippable: { slot: 'HEAD' } });
    expect(items.wing.Pack).toEqual({ model: 'gems:worn/wing' });
    expect(JSON.parse(out.text('pack/external_packs/gems/assets/gems/models/item/gem.json')).display).toEqual({ head: { scale: [2, 2, 2] } });
    expect(found(out.report, 'missing')).toEqual([]);
    expect(found(out.report, 'error')[0].where).toEqual(['gems:loop: its templates never end']);
    expect(out.report.findings.flatMap(({ where }) => where)).toContain('hat: events');
  });
  it('rewrites furniture, blocks, recipes and images', async () => {
    const { out } = await convert();
    const items = out.yaml('items/gems.yml');
    expect(items.chair.Mechanics.furniture).toEqual({
      item: 'chair_model', properties: { translation: '-0.5,0,0' }, hitbox: { barriers: ['0,0,0', '-1,0,0'], interactions: ['0,0,0 0.7,1.2'] },
      limited_placing: { floor: true, wall: false, roof: false }, restricted_rotation: 'VERY_STRICT', seats: ['0,0,0.1'], block_sounds: { break: { sound: 'minecraft:block.wood.break' } },
      drop: { silktouch: false, loots: [{ nacro_item: 'chair' }] },
    });
    expect(items.ore).toMatchObject({ Pack: { model: 'gems:block/ore' }, Mechanics: { custom_block: { type: 'NOTEBLOCK', hardness: 3, light: 7, drop: { best_tool: 'PICKAXE', loots: [{ nacro_item: 'ore' }] } } } });
    expect(JSON.parse(out.text('pack/external_packs/gems/assets/gems/models/block/ore.json'))).toEqual({ parent: 'minecraft:block/cube_all', textures: { all: 'gems:block/ore' } });
    expect(out.yaml('recipes/shaped/gems.yml').chair).toEqual({ result: { nacro_item: 'chair', amount: 2 }, shape: ['A_A', 'AAA'], ingredients: { A: { nacro_item: 'gem' } } });
    expect(out.yaml('recipes/furnace/gems.yml').gem).toEqual({ result: { nacro_item: 'gem' }, input: { nacro_item: 'ore' }, cookingTime: 100, experience: 0 });
    expect(out.yaml('glyphs/gems.yml').star).toEqual({ texture: 'gems:ruby', height: 9, ascent: 7, placeholders: [':star:'], is_emoji: true });
  });
});

describe('an ItemsAdder pack', () => {
  const head = { rotation: [0, 180, 0], translation: [0, -30.44, 0], scale: [1.6, 1.6, 1.6] };
  const files: Files = {
    'contents/gems/configs/items.yml': `
info:
  namespace: gems
armors_rendering:
  ruby-set:
    layer_1: armor/ruby_1
    layer_2: armor/ruby_2.png
items:
  base_sword:
    template: true
    resource: { material: IRON_SWORD, generate: false, model_path: sword }
    enchants: [ 'SHARPNESS:3' ]
  ruby_sword:
    variant_of: base_sword
    display_name: '&c&lRuby &#ff00aaSword'
    lore: [ '&7Hot' ]
    attribute_modifiers: { mainhand: { attackDamage: 7.5 } }
    durability: { max_custom_durability: 400 }
    events: { interact: { right: { play_sound: { name: a } } } }
  ruby_boots:
    display_name: Boots
    resource: { generate: true, textures: [ boots.png ] }
    specific_properties: { armor: { slot: feet, custom_armor: ruby-set } }
  bow:
    resource: { material: BOW, generate: false, model_path: bow }
  cap:
    resource: { material: PAPER, generate: false, model_path: sword }
    behaviours: { hat: true }
  wing:
    resource: { material: PAPER, generate: false, model_path: sword }
  chest:
    enabled: false
    resource: { material: PAPER, generate: false, model_path: chest }
    behaviours:
      furniture: { entity: armor_stand, solid: true, light_level: 9, hitbox: { width: 2, height: 1, length: 1, width_offset: 0.5 }, placeable_on: { floor: true, walls: true, ceiling: false } }
      furniture_sit: { sit_height: 0.9 }
  ore:
    resource: { material: PAPER, generate: true, textures: [ ore ] }
    specific_properties: { block: { placed_model: { type: REAL_NOTE }, hardness: 4, break_tools_whitelist: [ IRON_PICKAXE ] } }
  same: { resource: { material: PAPER, generate: true, textures: [ ore ] } }
font_images:
  star: { path: ore.png, scale_ratio: 9, y_position: 7 }
recipes:
  crafting_table:
    sword: { pattern: [ XRX, XRX, XSX ], ingredients: { R: 'gems:ore', S: STICK }, result: { item: 'gems:ruby_sword', amount: 1 } }
  cooking:
    smelt: { machines: [ FURNACE, BLAST_FURNACE ], ingredient: { item: ore }, result: { item: DIAMOND, amount: 2 }, exp: 1, cook_time: 80 }
  magic: { spell: { result: { item: ore } } }
categories: { all: { icon: 'gems:ore' } }
`,
    'contents/other/configs/items.yml': 'info: { namespace: other }\nitems:\n  same: { resource: { material: PAPER, generate: true, textures: [ ore ] } }\n',
    ...Object.fromEntries(['sword', 'bow', 'bow_0', 'bow_1', 'bow_2'].map((name) => [`contents/gems/resourcepack/assets/gems/models/${name}.json`, model('gems:ore')])),
    'contents/gems/resourcepack/assets/gems/models/chest.json': model('gems:ore', { display: { head } }),
    ...Object.fromEntries(['ore', 'boots', 'armor/ruby_1', 'armor/ruby_2'].map((name) => [`contents/gems/resourcepack/assets/gems/textures/${name}.png`, png])),
    // Without an assets folder, which ItemsAdder allows too.
    'contents/other/textures/ore.png': png,
  };
  const convert = async () => { const project = await open(files, 'Gems.zip'); return { rows: project.analysis().rows, out: build(project, project.analysis().rows.map((row) => ({ ...row, keep: true })), 'Gems') }; };

  it('rewrites the items', async () => {
    const { rows, out } = await convert();
    expect(rows.map(({ id }) => id)).toEqual(['ruby_sword', 'ruby_boots', 'bow', 'cap', 'wing', 'chest', 'ore', 'gems_same', 'other_same']);
    expect(rows.filter(({ keep }) => !keep).map(({ id }) => id)).toEqual(['chest']);
    const items = out.yaml('items/gems.yml');
    expect(items.ruby_sword).toEqual({
      itemname: '<red><bold>Ruby <#ff00aa>Sword', material: 'IRON_SWORD', lore: ['<gray>Hot'], Pack: { model: 'gems:sword' }, Enchantments: { sharpness: 3 },
      AttributeModifiers: [{ attribute: 'ATTACK_DAMAGE', amount: 7.5, operation: 'ADD_NUMBER', slot: 'MAINHAND' }], Components: { max_damage: 400 },
    });
    expect(items.ruby_boots).toMatchObject({ material: 'LEATHER_BOOTS', Pack: { parent_model: 'item/generated', texture: 'gems:boots' }, CustomArmor: { id: 'ruby_set', layer1: 'gems:armor/ruby_1', layer2: 'gems:armor/ruby_2' } });
    expect(items.bow.Pack).toEqual({ model: 'gems:bow', pulling_models: ['gems:bow_0', 'gems:bow_1', 'gems:bow_2'] });
    expect(items.cap.Components).toEqual({ equippable: { slot: 'HEAD' } });
    expect(items.wing.Pack).toEqual({ model: 'gems:worn/wing' });
    expect(items.other_same.Pack.texture).toBe('other:ore');
    expect(out.paths).toContain('pack/external_packs/Gems/assets/other/textures/ore.png');
    expect(found(out.report, 'missing')).toEqual([]);
  });
  it('puts furniture and blocks where they were', async () => {
    const items = (await convert()).out.yaml('items/gems.yml');
    // On the armor stand this model was exactly one block big, and looked at the player.
    expect(items.chest.Mechanics.furniture).toEqual({
      hitbox: { barriers: ['0,0,0', '1,0,0'] }, limited_placing: { floor: true, wall: true, roof: false },
      lights: { lights: ['0,1,0 9'] }, seats: ['0,0.3,0'], drop: { silktouch: false, loots: [{ nacro_item: 'chest' }] },
    });
    expect(items.ore).toMatchObject({
      Pack: { parent_model: 'block/cube_all', texture: 'gems:ore' },
      Mechanics: { custom_block: { type: 'NOTEBLOCK', hardness: 4, drop: { best_tool: 'PICKAXE', loots: [{ nacro_item: 'ore' }] } } },
    });
  });
  it('rewrites recipes and images, and reports the rest', async () => {
    const { out } = await convert();
    expect(out.yaml('recipes/shaped/gems.yml').sword).toEqual({ result: { nacro_item: 'ruby_sword' }, shape: ['_R_', '_R_', '_S_'], ingredients: { R: { nacro_item: 'ore' }, S: { minecraft_type: 'STICK' } } });
    expect(out.yaml('recipes/blasting/gems.yml').smelt).toEqual({ result: { minecraft_type: 'DIAMOND', amount: 2 }, input: { nacro_item: 'ore' }, cookingTime: 80, experience: 1 });
    expect(out.yaml('glyphs/gems.yml').star).toEqual({ texture: 'gems:ore', height: 9, ascent: 7, placeholders: [':star:'], is_emoji: true });
    const texts = out.report.findings.flatMap(({ where }) => where);
    expect(texts).toContain('ruby_sword: events.interact');
    expect(texts).toContain('categories in contents/gems/configs/items.yml');
    expect(texts).toContain('spell (magic)');
  });
});

describe('things to wear', () => {
  const assets = (name: string, more: object = {}) => ({ [`assets/a/models/${name}.json`]: model(`a:${name}`, more), [`assets/a/textures/${name}.png`]: png });

  it('puts wings on the back, through the helmet slot', async () => {
    const out = build(await open({ ...assets('fire_wings', { display: { head: { scale: [0, 0, 0] } } }) }, 'Fire.zip'));
    expect(out.yaml('items/fire.yml').fire_wings).toEqual({
      itemname: 'Fire Wings', material: 'PAPER', Pack: { model: 'fire:worn/fire_wings' }, Components: { equippable: { slot: 'HEAD' } },
    });
    const worn = JSON.parse(out.text('pack/external_packs/Fire/assets/fire/models/worn/fire_wings.json'));
    expect(worn.parent).toBe('a:fire_wings');
    // The plate is 16 by 16 and 1 thick, from z 0 to 1. Its middle comes 4 below the neck, and its front 2.5 behind it.
    expect(worn.display.head).toEqual({ rotation: [0, 0, 0], scale: [1.6, 1.6, 1.6], translation: [0, -12.8, 16.8] });
    expect(JSON.parse(out.text('pack/external_packs/Fire/assets/a/models/fire_wings.json')).display.head.scale).toEqual([0, 0, 0]);
  });
  it('turns wings that were made sideways, so that they stick out behind the player', async () => {
    const faces = { north: { texture: '#0' } };
    const elements = [{ from: [7, 0, -12], to: [8, 16, 28], faces }, { from: [7, 4, 2], to: [8, 12, 14], faces }, { from: [8, 4, 7], to: [18, 12, 9], faces }];
    const out = build(await open(assets('dragon_wing', { elements, display: { gui: { rotation: [0, 90, 0] } } }), 'Dragon.zip'));
    const { head } = JSON.parse(out.text('pack/external_packs/Dragon/assets/dragon/models/worn/dragon_wing.json')).display;
    expect(head.rotation).toEqual([0, 270, 0]);
    expect(head.translation[0]).toBe(0);
  });
  it('makes it as big on the back as the visitor wants', async () => {
    const project = await open(assets('cape'), 'Cape.zip');
    const scale = (size?: number) => JSON.parse(build(project, project.analysis().rows.map((row) => ({ ...row, size }))).text('pack/external_packs/Cape/assets/cape/models/worn/cape.json')).display.head.scale[0];
    expect([scale(), scale(2)]).toEqual([1, 2]);
  });
  it('keeps the place that the maker chose on the back', async () => {
    const head = { rotation: [0, 180, 0], translation: [0, -20, -8], scale: [2, 2, 2] };
    const out = build(await open(assets('backpack', { display: { head } }), 'Bags.zip'));
    expect(JSON.parse(out.text('pack/external_packs/Bags/assets/bags/models/worn/backpack.json')).display.head).toEqual(head);
  });
  it('moves wings up to the back when their maker hung them below the player', async () => {
    const head = { rotation: [0, 180, 0], translation: [0.25, -57.75, -0.75], scale: [2, 2, 2] };
    const out = build(await open(assets('wing', { display: { head } }), 'Love.zip'));
    // The plate is centred, so only the 4 below the neck and the 4 up to the middle of the head count: -8 / 0.625.
    expect(JSON.parse(out.text('pack/external_packs/Love/assets/love/models/worn/wing.json')).display.head)
      .toEqual({ rotation: [0, 180, 0], translation: [0, -12.8, -10], scale: [2, 2, 2] });
  });
  it('makes an elytra when the pack has a texture for it', async () => {
    const project = await open({ ...assets('ice_wings'), 'assets/a/textures/entity/equipment/wings/ice.png': png }, 'Ice.zip');
    expect(project.analysis().rows).toMatchObject([{ kind: 'elytra', material: 'ELYTRA' }]);
    expect(build(project).yaml('items/ice.yml').ice_wings).toEqual({
      itemname: 'Ice Wings', material: 'ELYTRA', Pack: { model: 'a:ice_wings' }, CustomArmor: { id: 'ice_wings', elytra: 'a:entity/equipment/wings/ice' },
    });
    const other = build(project, project.analysis().rows.map((row) => withKind(row, 'back'))).yaml('items/ice.yml').ice_wings;
    expect(other).toMatchObject({ material: 'PAPER', Components: { equippable: { slot: 'HEAD' } } });
    expect(other.CustomArmor).toBeUndefined();
  });
  it('makes a Nexo item with only a texture wearable, and keeps its other settings', async () => {
    const project = await open({ 'Nexo/items/a.yml': 'cape:\n  material: PAPER\n  Pack:\n    texture: a:cape\n    custom_model_data: 5\n  Components:\n    max_stack_size: 1\n', 'Nexo/pack/assets/a/textures/cape.png': png }, 'Capes.zip');
    const { rows } = project.analysis();
    expect(rows[0].kind).toBe('item');
    const out = build(project, [withKind(rows[0], 'back')], 'Capes');
    expect(out.yaml('items/capes.yml').cape).toMatchObject({ Pack: { model: 'capes:worn/cape', custom_model_data: 5 }, Components: { max_stack_size: 1, equippable: { slot: 'HEAD' } } });
    expect(JSON.parse(out.text('pack/external_packs/Capes/assets/capes/models/worn/cape.json'))).toMatchObject({ parent: 'item/generated', textures: { layer0: 'a:cape' } });
  });
});

describe('a pack with only models', () => {
  it('turns the Asura pack into 7 items', async () => {
    const project = await open(asura, 'Asura.zip');
    const { rows, report } = project.analysis();
    expect(rows.map(({ id }) => id)).toEqual(asuraNames);
    expect(rows.filter(({ material }) => material === 'PAPER')).toHaveLength(6);
    expect(rows.find(({ id }) => id === 'asura_sword')).toMatchObject({ material: 'NETHERITE_SWORD', kind: 'tool', name: 'Asura Sword' });
    expect(found(report, 'missing')).toEqual([]);
    expect(rows.find(({ id }) => id === 'asura_wings')).toMatchObject({ material: 'PAPER', kind: 'back' });

    const out = build(project);
    expect(out.fileName).toBe('Asura-for-NacroPacks.zip');
    expect(out.paths).toHaveLength(17);
    expect(found(out.report, 'warning').find(({ text }) => /worn on the head/.test(text))?.where).toHaveLength(6);
    expect(found(out.report, 'warning').find(({ text }) => /helmet slot/.test(text))?.where).toEqual(['asura_wings']);
    expect(out.paths.filter((path) => !path.startsWith('pack/external_packs/Asura/assets/asura/'))).toEqual(['README.txt', 'items/asura.yml']);
    expect(out.yaml('items/asura.yml').asura_sword).toEqual({ itemname: 'Asura Sword', material: 'NETHERITE_SWORD', Pack: { model: 'asura:asura_sword' } });
    expect(out.text('README.txt')).toContain('/nacropacks give asura_card_coin 1');
    expect(out.text('README.txt')).toContain('5. To see every item, use /nacropacks inv');
  });
  it('leaves out models that are parents, and keeps their files', async () => {
    const project = await open({ 'assets/a/models/item/base.json': model('a:x'), 'assets/a/models/item/gem.json': { parent: 'a:item/base' }, 'assets/a/textures/x.png': png });
    expect(project.analysis().rows.map(({ id }) => id)).toEqual(['gem']);
    expect(build(project).paths).toContain('pack/external_packs/My_Pack/assets/a/models/item/base.json');
  });
  it('writes furniture when the visitor chooses it', async () => {
    const project = await open({ 'assets/a/models/chair.json': model('a:x'), 'assets/a/textures/x.png': png });
    const [row] = project.analysis().rows;
    expect(row.kind).toBe('item');
    expect(build(project, [{ ...withKind(row, 'furniture'), id: 'oak_chair' }]).yaml('items/my_pack.yml').oak_chair.Mechanics.furniture)
      .toEqual({ hitbox: { barriers: ['0,0,0'] }, drop: { silktouch: false, loots: [{ nacro_item: 'oak_chair' }] } });
  });
  it('makes flat items when there are only textures', async () => {
    const project = await open({ 'assets/a/textures/item/ruby_axe.png': png, 'assets/a/textures/gui/menu.png': png });
    expect(build(project).yaml('items/my_pack.yml')).toEqual({ ruby_axe: { itemname: 'Ruby Axe', material: 'NETHERITE_AXE', Pack: { parent_model: 'item/handheld', texture: 'a:item/ruby_axe' } } });
  });
});

describe('a Nexo pack', () => {
  it('leaves no nexo_item and keeps the nexo namespace', async () => {
    const project = await open(nexo, 'Ruby Set.zip');
    const out = build(project);
    expect(out.paths).toEqual([
      'README.txt', 'glyphs/ruby_set.yml', 'items/ruby_set.yml',
      'pack/external_packs/Ruby_Set/assets/nexo/models/item/ruby_chair.json',
      ...['font/ruby', 'item/ruby_chair', 'item/ruby_sword'].map((name) => `pack/external_packs/Ruby_Set/assets/nexo/textures/${name}.png`),
      'recipes/shaped/ruby_set.yml',
    ]);
    for (const path of out.paths) if (path.endsWith('.yml')) expect(out.text(path)).not.toContain('nexo_item');
    const items = out.yaml('items/ruby_set.yml');
    expect(items.ruby_chair.Pack.model).toBe('nexo:item/ruby_chair');
    expect(items.ruby_chair.Mechanics.furniture.drop.loots[0].nacro_item).toBe('ruby_chair');
    expect(out.yaml('glyphs/ruby_set.yml').ruby_icon).toEqual({ texture: 'nexo:font/ruby', ascent: 8, height: 9, char: 'ꐀ' });
    expect(found(out.report, 'missing')).toEqual([]);
  });
  it('keeps unknown options and asks to check them', async () => {
    const out = build(await open(nexo));
    expect(out.yaml('items/ruby_set.yml').ruby_chair.shiny_new_option).toBe(true);
    expect(found(out.report, 'check')[0].where).toEqual(['ruby_chair: shiny_new_option is not an option we know']);
  });
  it('updates every reference when the IDs get a prefix', async () => {
    const project = await open(nexo);
    const out = build(project, prefixIds(project.analysis().rows, 'shop_'));
    const items = out.yaml('items/ruby_set.yml');
    expect(Object.keys(items)).toEqual(['shop_ruby_sword', 'shop_ruby_chair']);
    expect(items.shop_ruby_sword.Components.use_remainder.nacro_item).toBe('shop_ruby_chair');
    expect(items.shop_ruby_chair.Mechanics.furniture.drop.loots[0].nacro_item).toBe('shop_ruby_chair');
    expect(items.shop_ruby_chair.Mechanics.furniture.evolution.next_stage).toBe('shop_ruby_sword');
    const recipe = out.yaml('recipes/shaped/ruby_set.yml').ruby_sword_recipe;
    expect(recipe.result.nacro_item).toBe('shop_ruby_sword');
    expect(recipe.ingredients).toMatchObject({ N: { minecraft_type: 'STICK' } });
    expect(JSON.stringify(recipe)).toContain('shop_ruby_chair');
    expect(items.shop_ruby_chair.Pack.model).toBe('nexo:item/ruby_chair');
    expect(out.text('README.txt')).toContain('- shop_ruby_chair: shiny_new_option');
  });
  it('writes only what the visitor changed', async () => {
    const project = await open(nexo);
    const [sword, chair] = project.analysis().rows;
    const out = build(project, [withMaterial({ ...sword, name: 'Blade' }, 'netherite sword'), { ...chair, keep: false }]);
    expect(out.yaml('items/ruby_set.yml')).toEqual({ ruby_sword: { itemname: 'Blade', material: 'NETHERITE_SWORD', Pack: { parent_model: 'item/handheld', texture: 'nexo:item/ruby_sword' }, Components: { use_remainder: { nacro_item: 'ruby_chair' } } } });
    expect(found(out.report, 'missing')[0].text).toContain('ruby_chair was left out');
  });
  it('lists both items when an ID is used twice', async () => {
    const project = await open({ 'items/a.yml': 'gem:\n  material: PAPER\n  Pack: { texture: item/apple }\ngem:\n  material: STICK\n  Pack: { texture: item/stick }\n' });
    const { rows } = project.analysis();
    expect([...idProblems(rows).values()]).toEqual(['twice', 'twice']);
    expect(() => project.build(rows, 'x')).toThrow();
    expect(Object.keys(build(project, fixIds(rows)).yaml('items/my_pack.yml'))).toEqual(['gem', 'gem_2']);
  });
});

describe('furniture on the floor', () => {
  // Drawn 1 wide, from the floor to 8 high, with a knob at the front, the way furniture for frames is made.
  const elements = [
    { from: [0, 0, 0], to: [16, 8, 16], faces: { up: { texture: '#a' } } }, { from: [7, 0, -1], to: [9, 8, 0], faces: { north: { texture: '#a' } } },
  ];
  const files = (display: object, options: object) => ({
    'assets/a/models/chest.json': { textures: { a: 'a:chest' }, elements, display }, 'assets/a/textures/chest.png': png,
    'Nexo/items/a.yml': JSON.stringify({ chest: { itemname: 'Chest', material: 'PAPER', Pack: { model: 'a:chest' }, Mechanics: { furniture: { hitbox: { barriers: ['0,0,0'] }, ...options } } } }),
  });
  /** Where a corner of the model ends up, in pixels from the middle of the floor. */
  const corner = async (files: Record<string, unknown>, point: number[]) => {
    const preview = (await open(files as never)).preview(0, 'placed');
    if (preview.kind !== 'model' || !preview.stands) return undefined;
    const [middle, ...steps] = preview.stands;
    return middle.map((value, i) => Math.round((value + steps.reduce((sum, step, n) => sum + step[i] * (point[n] - 8), 0)) * 100) / 100 + 0);
  };
  it('stands on the floor with its front to the player', async () => {
    const floor = { limited_placing: { floor: true, wall: false, roof: false } };
    // The knob is at -z in the model, and the player at +z.
    expect(await corner(files({}, floor), [8, 0, -1])).toEqual([0, 0, 9]);
    // Lying in a frame it is half as big, which is why its maker doubles it.
    const fixed = { rotation: [-90, 0, 0], translation: [0, 0, -16], scale: [2, 2, 2] };
    expect(await corner(files({ fixed }, { ...floor, properties: { display_transform: 'FIXED' } }), [8, 0, -1])).toEqual([0, 0, 9]);
    expect(await corner(files({ fixed }, { ...floor, properties: { display_transform: 'FIXED' } }), [8, 8, 8])).toEqual([0, 8, 0]);
    expect(await corner(files({}, { ...floor, properties: { scale: '2,2,2', translation: '0,0.5,0', left_rotation: '0,1,0,0' } }), [8, 0, -1])).toEqual([0, 0, -18]);
  });
  it('is not shown on the floor when it only goes on the wall', async () => {
    expect(await corner(files({}, { limited_placing: { floor: false, wall: true } }), [8, 0, 8])).toBeUndefined();
  });
  it('puts a model on the floor that hangs above it or goes through it', async () => {
    const shape = (y: number) => ({ 'assets/a/models/box.json': { textures: { a: 'a:box' }, elements: [{ from: [0, y, 0], to: [16, y + 8, 16], faces: { up: { texture: '#a' } } }] }, 'assets/a/textures/box.png': png });
    const made = async (y: number) => {
      const project = await open(shape(y));
      return build(project, project.analysis().rows.map((row) => withKind(row, 'furniture'))).yaml('items/my_pack.yml').box.Mechanics.furniture.properties;
    };
    expect([await made(0), await made(-4), await made(8)]).toEqual([undefined, { translation: '0,0.25,0' }, { translation: '0,-0.5,0' }]);
    expect(await corner(shape(-4), [8, -4, 8])).toEqual([0, 0, 0]);
  });
});

describe('previews', () => {
  it('reads boxes, uv and rotation for the 3D view', async () => {
    const preview = (await open(asura)).preview(0);
    if (preview.kind !== 'model') throw new Error(preview.kind);
    expect(preview.textures).toHaveLength(1);
    expect(preview.boxes[0].faces.north).toEqual({ uv: [0, 0, 16, 16], turn: 0, texture: 0 });
    expect(preview.boxes[0].faces.south!.uv).toEqual([0, 0, 16, 16]);
  });
  it('shows flat textures, and still converts what it cannot show', async () => {
    const project = await open(nexo);
    expect(project.preview(0).kind).toBe('flat');
    const broken = await open({ 'assets/a/models/odd.json': { elements: [{ from: 'x' }, null, { from: [0, 0, 0], to: [1, 1, 1], faces: { up: { texture: '#none' } } }] } });
    expect(broken.preview(0).kind).toBe('none');
    expect(Object.keys(build(broken).yaml('items/my_pack.yml'))).toEqual(['odd']);
  });
});

describe('checks', () => {
  it('reports missing textures and parents, but not the ones Minecraft has', async () => {
    const project = await open({
      'assets/a/models/one.json': { parent: 'a:gone', textures: { layer0: 'a:lost', layer1: 'item/apple', layer2: 'item/not_a_real_item' } },
      'assets/a/models/two.json': { parent: 'item/generated', textures: { layer0: 'minecraft:item/diamond' } },
    });
    const missing = found(project.analysis().report, 'missing');
    expect(missing.map(({ text }) => text)).toEqual(['The model a:gone is not in the pack', 'The texture a:lost is not in the pack', 'The texture minecraft:item/not_a_real_item is not in the pack']);
    expect(missing[0].where).toEqual(['assets/a/models/one.json']);
  });
  it('names the files with mistakes and goes on', async () => {
    const project = await open({ ...nexo, 'Ruby Set/Nexo/items/bad.yml': 'a: [1\nb: "', 'Ruby Set/Nexo/pack/assets/nexo/models/bad.json': '{ nope' });
    const errors = found(project.analysis().report, 'error').flatMap(({ where }) => where).join('\n');
    expect(errors).toContain('items/bad.yml');
    expect(errors).toContain('models/bad.json');
    expect(project.analysis().rows).toHaveLength(2);
  });
  it('drops files that do not belong in a pack', async () => {
    const out = build(await open({ ...asura, 'Asura/assets/asura/run.js': 'x', 'Asura/plugin.jar': 'x' }));
    expect(out.paths.some((path) => /run\.js|\.jar/.test(path))).toBe(false);
    expect(found(out.report, 'skipped').flatMap(({ where }) => where)).toEqual(expect.arrayContaining(['Asura/assets/asura/run.js', 'Asura/plugin.jar']));
  });
  it('guesses materials from whole words', () => {
    expect(['ruby_pickaxe', 'ruby_axe', 'Fire-Hoe', 'long_bow', 'elbow', 'shield', 'swordfish'].map(guessMaterial))
      .toEqual(['NETHERITE_PICKAXE', 'NETHERITE_AXE', 'NETHERITE_HOE', 'BOW', 'PAPER', 'SHIELD', 'PAPER']);
  });
  it('warns about wings and backpacks, but not about hats', () => {
    expect(['asura_wings', 'red_backpack', 'santa_hat', 'wingless'].map(wornOnBack)).toEqual([true, true, false, false]);
  });
  it('makes IDs and names', () => {
    expect(cleanId('Épée du Roi!')).toBe('epee_du_roi');
    expect(titled('asura_card_coin')).toBe('Asura Card Coin');
  });
});

describe('unsafe packs', () => {
  it('ignores paths that lead out of the pack', async () => {
    expect(['../a', 'a/../../b', '/etc/passwd', 'C:\\a', '..\\a', '\\\\host\\a'].map(safePath)).toEqual(Array(6).fill(undefined));
    expect(safePath('a\\b//./c')).toBe('a/b/c');
    const project = await open({ ...asura, '../../assets/evil/models/a.json': '{}', '/assets/evil/models/b.json': '{}' });
    expect(project.analysis().rows).toHaveLength(7);
    expect(found(project.analysis().report, 'skipped')[0].where).toHaveLength(2);
    expect(build(project).paths.some((path) => /evil|\.\./.test(path))).toBe(false);
  });
  it('stops at too many files, too many bytes, a password or damage', async () => {
    expect(await problem(zip(Object.fromEntries(Array.from({ length: maxFiles + 1 }, (_, i) => [`${i}`, '']))))).toBe('tooMany');
    const central = (bytes: Uint8Array) => { let at = bytes.length - 22; while (bytes[at] !== 0x50 || bytes[at + 1] !== 0x4b || bytes[at + 2] !== 1) at -= 1; return at; };
    const huge = zip(asura);
    new DataView(huge.buffer, huge.byteOffset).setUint32(central(huge) + 24, 0x30000000, true);
    expect(await problem(huge)).toBe('tooBig');
    const locked = zip(asura);
    locked[central(locked) + 8] |= 1;
    expect(await problem(locked)).toBe('encrypted');
    expect(await problem(zip(asura).slice(0, -40))).toBe('corrupted');
  });
  it('does not unpack more than a file says it holds', async () => {
    const bomb = zip({ 'assets/a/models/a.json': `{"textures":{"0":"${'a'.repeat(1e6)}"}}` });
    let at = bomb.length - 22;
    while (bomb[at] !== 0x50 || bomb[at + 1] !== 0x4b || bomb[at + 2] !== 1) at -= 1;
    new DataView(bomb.buffer, bomb.byteOffset).setUint32(at + 24, 10, true);
    const outcome = await open(bomb).then((project) => project.analysis().rows.length, (error) => error.problem);
    expect(outcome === 0 || outcome === 'corrupted' || outcome === 'unsupported').toBe(true);
  });
});

describe('a tooltip pack', () => {
  const sprites = 'Fire/assets/fire/textures/gui/sprites/tooltip';
  const meta = { gui: { scaling: { type: 'nine_slice', width: 100, height: 100, border: 9 } } };
  const files: Files = {
    [`${sprites}/fire_background.png`]: png, [`${sprites}/fire_background.png.mcmeta`]: meta,
    [`${sprites}/fire_frame.png`]: png, [`${sprites}/fire_frame.png.mcmeta`]: { gui: { scaling: { type: 'nine_slice', width: 100, height: 100, border: { left: 1, top: 2, right: 3, bottom: 4 } } } },
  };
  it('gives every tooltip an item to try it on', async () => {
    const project = await open(files);
    const { type, rows, tooltips } = project.analysis();
    expect([type, tooltips]).toEqual(['tooltips', ['fire:fire']]);
    expect(project.preview(0, 'tooltip:fire:fire')).toMatchObject({ kind: 'tooltip', slices: [{ width: 100, border: [9, 9, 9, 9] }, { border: [1, 2, 3, 4] }] });
    const out = build(project, rows, 'Fire');
    expect(out.yaml('items/fire.yml')).toEqual({ fire: { itemname: 'Fire', material: 'NETHERITE_SWORD', Components: { tooltip_style: 'fire:fire' } } });
    expect(out.paths).toContain('pack/external_packs/Fire/assets/fire/textures/gui/sprites/tooltip/fire_frame.png.mcmeta');
    expect(out.text('README.txt')).toContain('tooltip_style: fire:fire');
  });
  it('lets items have another tooltip, or none', async () => {
    const project = await open({ ...files, 'Fire/items/a.yml': 'a:\n  material: PAPER\n  Components: { tooltip_style: "fire:fire" }\nb:\n  material: PAPER\n  Components: { max_stack_size: 1 }\nc:\n  material: PAPER\n  Components: { tooltip_style: "fire:gone" }\n' });
    const { rows, report } = project.analysis();
    expect(rows.map(({ tooltip }) => tooltip)).toEqual(['fire:fire', undefined, 'fire:gone']);
    expect(found(report, 'missing')).toEqual([{ level: 'missing', text: 'The tooltip fire:gone is not in the pack', where: ['item c'] }]);
    const items = build(project, rows.map((row) => ({ ...row, tooltip: row.id === 'b' ? 'fire:fire' : undefined })), 'x').yaml('items/x.yml');
    expect(items.a).toEqual({ material: 'PAPER' });
    expect(items.b.Components).toEqual({ max_stack_size: 1, tooltip_style: 'fire:fire' });
  });
});

describe('an emoji pack', () => {
  const files: Files = {
    'Plugins/Nexo/glyphs/faces.yml': "smile:\n  texture: lab:faces/smile.png\n  height: 10\n  ascent: 8\n  is_emoji: true\n  placeholders: [':smile:']\n  permission: faces.smile\nsad:\n  texture: lab:faces/sad.png\n  height: 10\n  ascent: 8\n  is_emoji: true\n  placeholders: [':sad:']\n",
    'Plugins/Nexo/pack/assets/lab/textures/faces/smile.png': png, 'Plugins/Nexo/pack/assets/lab/textures/faces/sad.png': png,
    'Plugins/ItemsAdder/contents/faces/configs/faces.yml': 'info: { namespace: faces }\nfont_images:\n  smile: { path: font/smile.png, scale_ratio: 10, y_position: 9, show_in_gui: true, suggest_in_command: true }\n',
    'Plugins/ItemsAdder/contents/faces/resourcepack/assets/faces/textures/font/smile.png': png,
    'Files/smile.png': png,
  };
  it('converts a pack with only emojis, without the files for another plugin', async () => {
    const project = await open(files, 'Faces v3.0.zip');
    const { emojis, rows, report, name } = project.analysis();
    expect([rows, name]).toEqual([[], 'Faces v3.0']);
    expect(emojis).toMatchObject([{ id: 'smile', typed: ':smile:', permission: 'faces.smile', chat: true }, { id: 'sad', typed: ':sad:' }]);
    expect(found(report, 'missing')).toEqual([]);
    expect(project.preview(1, 'glyph').kind).toBe('flat');
    const out = build(project, rows, 'Faces');
    expect(out.paths).toEqual(['README.txt', 'glyphs/faces.yml', 'pack/external_packs/Faces/assets/lab/textures/faces/sad.png', 'pack/external_packs/Faces/assets/lab/textures/faces/smile.png']);
    expect(out.yaml('glyphs/faces.yml').smile).toEqual({ texture: 'lab:faces/smile.png', height: 10, ascent: 8, is_emoji: true, placeholders: [':smile:'], permission: 'faces.smile' });
    expect(out.text('README.txt')).toMatch(/Type :smile: in chat[^]*faces\.smile/);
    expect(out.text('README.txt')).not.toContain('/nacropacks give');
  });
  it('writes what the visitor changed', async () => {
    const project = await open(files);
    const [smile, sad] = project.analysis().emojis;
    const { parts, report, first } = project.build([], 'Faces', [{ ...smile, keep: false }, { ...sad, typed: ':sad:, :( ', permission: '' }]);
    expect(report.converted.glyphs).toBe(1);
    expect(first).toEqual({ item: undefined, tooltip: undefined, menu: false, emoji: { typed: ':sad:', permission: '' } });
    expect(new TextDecoder().decode(unzipSync(Uint8Array.from(parts.flatMap((part) => [...part])))['glyphs/faces.yml'])).toMatch(/^sad:[^]*- ?":sad:"\n[^]*:\([^]*permission: ""/);
  });
  it('reads the emojis of ItemsAdder and Oraxen', async () => {
    const adder = await open(Object.fromEntries(Object.entries(files).filter(([path]) => path.includes('ItemsAdder'))));
    expect(build(adder, [], 'x').yaml('glyphs/x.yml').smile).toEqual({ texture: 'faces:font/smile', height: 10, ascent: 9, placeholders: [':smile:'], is_emoji: true, tabcomplete: true });
    const oraxen = await open({ 'Oraxen/glyphs/a.yml': "heart:\n  texture: a/heart\n  ascent: 8\n  height: 8\n  chat:\n    placeholders: ['<3']\n    permission: a.heart\n    tabcomplete: true\n", 'Oraxen/pack/textures/a/heart.png': png });
    expect(build(oraxen, [], 'x').yaml('glyphs/x.yml').heart).toEqual({ texture: 'a/heart', ascent: 8, height: 8, placeholders: ['<3'], permission: 'a.heart', tabcomplete: true });
  });
});

describe('an escape menu', () => {
  const lang = (paths: { files: Record<string, Uint8Array> }, name: string) => JSON.parse(strFromU8(Object.entries(paths.files).find(([path]) => path.endsWith(`minecraft/lang/${name}.json`))![1]));
  it('keeps the texts of a Nexo pack and puts its images in the font of the menu', async () => {
    const project = await open({
      'Nexo/glyphs/esc.yml': 'esc: { texture: lab:esc, ascent: 40, height: 200 }\nraw: { texture: lab:esc, ascent: 40, height: 200, char: "\uE123" }\nother: { texture: lab:esc, ascent: 8, height: 8 }\n',
      'Nexo/pack/assets/lab/textures/esc.png': png,
      'Nexo/pack/assets/minecraft/lang/global.json': { 'menu.game': '<shift:-90><glyph:esc>', 'gui.stats': '\uE123', 'menu.options': '<glyph:gone>' },
    });
    expect(found(project.analysis().report, 'missing')).toEqual([{ level: 'missing', text: 'The image gone is not in the pack', where: ['escape menu'] }]);
    const out = build(project);
    const glyphs = out.yaml('glyphs/my_pack.yml');
    expect([glyphs.esc.font, glyphs.raw.font, glyphs.other.font]).toEqual(['minecraft:default', 'minecraft:default', undefined]);
    expect(lang(out, 'global')['menu.game']).toBe('<shift:-90><glyph:esc>');
    expect(out.text('README.txt')).toContain('Press Esc');
  });
  it('rewrites the texts of ItemsAdder', async () => {
    const project = await open({
      'contents/esc/configs/esc.yml': "info: { namespace: esc }\nfont_images:\n  esc_menu: { path: gui/esc.png, scale_ratio: 200, y_position: 40 }\nminecraft_lang_overwrite:\n  one:\n    entries:\n      menu.game: ':offset_-90::esc_menu:'\n      menu.returnToGame: '&aBack: now'\n      item.minecraft.stick: ':esc_menu:'\n    languages: [ ALL ]\n  two:\n    entries: { gui.stats: Zahlen }\n    languages: [ de_de ]\n",
      'contents/esc/textures/gui/esc.png': png,
    });
    const out = build(project);
    expect(lang(out, 'global')).toEqual({ 'menu.game': '<shift:-90><glyph:esc_menu>', 'menu.returnToGame': '§aBack: now' });
    expect(lang(out, 'de_de')).toEqual({ 'gui.stats': 'Zahlen' });
    expect(Object.values(out.yaml(out.paths.find((path) => path.startsWith('glyphs/'))!))).toEqual([{ texture: 'esc:gui/esc', height: 200, ascent: 40, font: 'minecraft:default' }]);
    expect(found(out.report, 'check')).toHaveLength(1);
  });
  it('takes a plain resource pack, without making items of its pictures', async () => {
    const project = await open({
      'Esc/assets/minecraft/lang/en_us.json': { 'menu.game': '\uE000' }, 'Esc/assets/esc/textures/menu.png': png,
      'Esc/assets/minecraft/font/default.json': { providers: [{ type: 'bitmap', file: 'esc:menu.png', ascent: 40, height: 200, chars: ['\uE000'] }] },
    });
    expect(project.analysis()).toMatchObject({ type: 'menus', rows: [], emojis: [], menu: true });
    expect(build(project, [], 'Esc').paths).toEqual(['README.txt', ...['esc/textures/menu.png', 'minecraft/font/default.json', 'minecraft/lang/en_us.json'].map((path) => `pack/external_packs/Esc/assets/${path}`)]);
  });
});

describe('YAML', () => {
  it('reads and writes it as Minecraft plugins do', () => {
    const entries = readYaml('a:\n  y: 1\n  N: on\n  z: "yes"\n  t: "12:30"\n  n: "0123"\n  list: [0,0,0]\n  c: "#ff0000"\n  s: 0,1,0 15\n');
    expect(entries).toEqual([['a', { y: 1, N: true, z: 'yes', t: '12:30', n: '0123', list: [0, 0, 0], c: '#ff0000', s: '0,1,0 15' }]]);
    const text = writeYaml(entries);
    expect(text).toMatch(/^ {2}y: 1$/m);
    expect(text).toMatch(/z: "yes"/);
    expect(text).toMatch(/t: "12:30"/);
    expect(text).toMatch(/n: "0123"/);
    expect(readYaml(text)).toEqual(entries);
  });
  it('does not run or build anything', () => {
    expect(readYaml('a: !!javax.script.ScriptEngineManager [x]\n__proto__:\n  bad: true\n')[0]).toEqual(['a', ['x']]);
    expect(({} as { bad?: boolean }).bad).toBeUndefined();
    const bomb = ['a0: &a0 [x,x,x,x,x,x,x,x,x]', ...Array.from({ length: 9 }, (_, i) => `a${i + 1}: &a${i + 1} [${Array(9).fill(`*a${i}`).join(',')}]`)].join('\n');
    expect(() => readYaml(bomb)).toThrow();
  });
});
