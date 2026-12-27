// Oraxen configs. NacroPacks writes its items nearly the same way, so only the options that differ are moved.
import { cleanId } from './ids';
import type { Configs } from './nexo';
import { at, copy, miniMessage, round, take, takeNumber, takeText, texts } from './options';
import type { Resources } from './resources';
import type { Findings } from './types';
import { type Data, isData } from './yaml';

/** Where a file of an Oraxen pack belongs. Its `pack` folder stands for the `minecraft` namespace. */
export function oraxenAsset(path: string) {
  const [, before, folder, rest] = path.match(/^((?:.*\/)?pack)\/(models|textures|sounds|font|lang|shaders)\/(.+)$/i) ?? [];
  // Oraxen's own files, which it puts in every pack folder.
  const own = /^textures$/i.test(folder) && /^(required\/|models\/armor\/chainmail_)/i.test(rest);
  return rest && !own && !/(^|\/)assets\//i.test(path) ? { before, after: `assets/minecraft/${folder.toLowerCase()}/${rest}` } : undefined;
}

/** Gives an option another name or place. A value that is there already stays. */
function move(data: Data, from: string, to: string) {
  const value = take(data, from);
  if (value !== undefined && at(data, to) === undefined) put(data, to, value);
}
function put(data: Data, path: string, value: unknown) {
  const keys = path.split('.');
  const last = keys.pop()!;
  let parent = data;
  for (const key of keys) {
    if (!isData(parent[key])) parent[key] = {};
    parent = parent[key] as Data;
  }
  parent[last] = value;
}
/** A copy in which every `oraxen_item` is a `nacro_item`. */
const renamed = (value: unknown): unknown => Array.isArray(value) ? value.map(renamed) : isData(value)
  ? Object.fromEntries(Object.entries(value).map(([key, each]) => [key === 'oraxen_item' ? 'nacro_item' : key, renamed(each)])) : value;
const plain = (text: unknown) => typeof text === 'string' ? miniMessage(text) : text;
const parts = (item: Data, path: string) => { const value = at(item, path); return isData(value) ? value : undefined; };

export function readOraxen({ items, glyphs, recipes }: Configs, resources: Resources, findings: Findings): Configs {
  const armors = armorTextures(resources);
  return {
    items: items.map(([id, item]) => [id, readItem(id, renamed(copy(item)) as Data, armors, resources, findings)]),
    glyphs: glyphs.flatMap(([id, glyph]): [string, Data][] => {
      if (/^(textures\/)?required\//.test(String(glyph.texture ?? ''))) { findings.add('skipped', 'Images that Oraxen adds to every pack. NacroPacks has its own', id); return []; }
      // What has to do with chat is in a section of its own here.
      const { chat, ...rest } = copy(glyph) as Data;
      return [[id, { ...rest, ...isData(chat) ? chat : {} }]];
    }),
    recipes: new Map([...recipes].map(([type, list]) => [type, list.map(([id, recipe]) => [id, renamed(recipe) as Data])])),
  };
}

/** Oraxen finds the armor that players see by name: `ruby_armor_layer_1.png` goes with `ruby_chestplate`. */
function armorTextures(resources: Resources) {
  const armors = new Map<string, Data>();
  for (const path of resources.files.keys()) {
    const [, space, name, armor, layer] = path.match(/^assets\/([^/]+)\/textures\/((?:.+\/)?([^/]+)_armor_layer_([12]))\.png$/i) ?? [];
    if (space) armors.set(armor, { ...armors.get(armor), [`layer${layer}`]: `${space}:${name}` });
  }
  return armors;
}

function readItem(id: string, item: Data, armors: Map<string, Data>, resources: Resources, findings: Findings): Data {
  const check = (text: string, where = id) => findings.add('check', text, where);
  const name = take(item, 'displayname');
  const out: Data = { ...name !== undefined && item.itemname === undefined ? { itemname: name } : {}, ...item };
  for (const option of ['itemname', 'customname']) if (option in out) out[option] = plain(out[option]);
  if (Array.isArray(out.lore)) out.lore = out.lore.map(plain);
  move(out, 'injectID', 'injectId');
  if (typeof out.trim_pattern === 'string') out.trim_pattern = out.trim_pattern.replace('oraxen', 'nacro');
  if (Array.isArray(out.AttributeModifiers)) for (const each of out.AttributeModifiers) if (isData(each)) for (const option of ['name', 'key', 'uuid']) delete each[option];

  const generated = take(out, 'Pack.generate_model') === true;
  const model = at(out, 'Pack.model');
  // With `generate_model`, the model option only gave a name to a model that Oraxen made itself.
  if (generated && typeof model === 'string' && !resources.model(model) && (at(out, 'Pack.textures') ?? at(out, 'Pack.texture'))) take(out, 'Pack.model');

  const [, armor] = id.match(/^(.+)_(helmet|chestplate|leggings|boots)$/i) ?? [];
  const layers = armors.get(armor);
  if (layers && !out.CustomArmor && !at(out, 'Pack.CustomArmor')) {
    out.CustomArmor = { id: cleanId(armor), ...layers };
    if (/^(minecraft:)?leather_/i.test(String(out.material)) && take(out, 'color') !== undefined) {
      findings.add('skipped', 'Leather colors that only told Oraxen which armor to show. NacroPacks finds it by name', id);
    }
  }

  move(out, 'Components.equippable.model', 'Components.equippable.asset_id');
  const asset = at(out, 'Components.equippable.asset_id');
  if (typeof asset === 'string') put(out, 'Components.equippable.asset_id', asset.replace('oraxen', 'nacro'));
  move(out, 'Mechanics.food.hunger', 'Mechanics.food.nutrition');
  move(out, 'Mechanics.food', 'Components.food');
  move(out, 'Mechanics.durability.value', 'Components.max_damage');
  move(out, 'Mechanics.music_disc.song', 'Components.jukebox_playable.song_key');
  if (take(out, 'Mechanics.hat.enabled') === true) put(out, 'Components.equippable.slot', 'HEAD');

  for (const [old, type] of [['noteblock', 'NOTEBLOCK'], ['stringblock', 'STRINGBLOCK'], ['chorusblock', 'CHORUSBLOCK']]) {
    const block = parts(out, `Mechanics.${old}`);
    if (!block || at(out, 'Mechanics.custom_block')) continue;
    take(out, `Mechanics.${old}`);
    if (take(block, 'custom_variation') !== undefined) check('Blocks get a new number from NacroPacks. Ones that Oraxen already placed in a world will not match');
    bestTool(block);
    const sapling = parts(block, 'sapling');
    for (const [from, to] of sapling ? saplings : []) move(sapling!, from, to);
    put(out, 'Mechanics.custom_block', { type, ...block });
  }
  const furniture = parts(out, 'Mechanics.furniture');
  if (furniture) readFurniture(furniture, id, check);

  for (const section of ['Mechanics.hat', 'Mechanics.food', 'Mechanics.durability', 'Mechanics.music_disc', 'Mechanics', 'Components', 'Pack']) {
    const value = parts(out, section);
    if (value && !Object.keys(value).length) take(out, section);
  }
  return out;
}

const saplings = Object.entries({
  canGrowNaturally: 'grows_naturally', naturalGrowthTime: 'natural_growth_time', canGrowFromBoneMeal: 'grows_from_bonemeal', boneMealGrowthSpeedup: 'bonemeal_growth_speedup',
  growSound: 'grow_sound', minLightLevel: 'min_light_level', requiresWaterSource: 'requires_water_source', schematicName: 'schematic',
  shouldCopyBiomes: 'copy_biomes', shouldCopyEntities: 'copy_entities', shouldReplaceBlocks: 'replace_blocks',
});

/** Oraxen takes a list of tools, NacroPacks one. */
function bestTool(data: Data) {
  const [tool] = texts(take(data, 'drop.best_tools'));
  if (tool && at(data, 'drop.best_tool') === undefined) put(data, 'drop.best_tool', tool);
}
/** `{ x: 1, y: 0, z: 0 }`, `origin` or `1,0,0` as a text of three numbers. */
const position = (value: unknown, otherwise = 0) => isData(value) ? ['x', 'y', 'z'].map((axis) => Number(value[axis] ?? otherwise) || 0).join(',') : value === 'origin' ? '0,0,0' : String(value);

function readFurniture(furniture: Data, id: string, check: (text: string, where?: string) => void) {
  bestTool(furniture);
  move(furniture, 'display_entity_properties', 'properties');
  for (const [from, to] of [
    ['properties.displayWidth', 'properties.display_width'], ['properties.displayHeight', 'properties.display_height'], ['farmblock_required', 'farmland_required'],
    ['evolution.rain_boost.boost_tick', 'evolution.rain_boost.rain_boost_tick'], ['evolution.bone_meal.chance', 'evolution.bone_meal.bone_meal_chance'],
    ['hitbox.interactionHitboxes', 'hitbox.interactions'], ['hitbox.barrierHitboxes', 'hitbox.barriers'],
  ]) move(furniture, from, to);

  const type = takeText(furniture, 'type')?.toUpperCase();
  if (type && type !== 'DISPLAY_ENTITY') {
    // An item in a frame is shown the way NacroPacks shows `FIXED`: at half its size, and lying down when it is on the floor.
    put(furniture, 'properties.display_transform', 'FIXED');
    if (!furniture.limited_placing) furniture.limited_placing = { floor: true, wall: true, roof: true };
    if (type !== 'ITEM_FRAME') check('Furniture that was not an item frame or a display. Place it on your server to see if it looks right', `${id}: ${type}`);
  }
  for (const option of ['scale', 'translation']) {
    const value = at(furniture, `properties.${option}`);
    if (isData(value)) put(furniture, `properties.${option}`, position(value, option === 'translation' ? 0 : at(furniture, 'properties.display_transform') === 'FIXED' ? 0.5 : 1));
  }

  const solid = take(furniture, 'barrier') === true;
  const list = take(furniture, 'barriers');
  const barriers = [...new Set([...solid ? ['0,0,0'] : [], ...Array.isArray(list) ? list.map((each) => position(each)) : []])];
  if (barriers.length && !at(furniture, 'hitbox.barriers')) put(furniture, 'hitbox.barriers', barriers);
  const [width, height] = [takeNumber(furniture, 'hitbox.width'), takeNumber(furniture, 'hitbox.height')];
  if ((width || height) && !['barriers', 'interactions', 'shulkers'].some((kind) => at(furniture, `hitbox.${kind}`))) put(furniture, 'hitbox.interactions', [`0,0,0 ${width ?? 1},${height ?? 1}`]);

  // Light and seats belonged to every solid block.
  const places = barriers.length ? barriers : ['0,0,0'];
  if (!isData(furniture.light)) {
    const light = takeNumber(furniture, 'light');
    if (light) put(furniture, 'lights.lights', places.map((place) => `${place} ${light}`));
  }
  const seat = take(furniture, 'seat');
  if (isData(seat) && !furniture.seats) {
    const lower = (Number(seat.height ?? 0) || 0) - 0.6;
    furniture.seats = places.map((place) => { const [x, y, z] = place.split(',').map(Number); return [x, round(y + lower), z].join(','); });
  }
}
