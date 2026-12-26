// ItemsAdder configs. They look nothing like NacroPacks configs, so every option we know is moved to its new place, and
// what is left over is reported.
import { headMiddle, headScale } from './back';
import { cleanId } from './ids';
import type { ConfigFile, Configs } from './nexo';
import type { Resources } from './resources';
import type { Display, Findings, Vec } from './types';
import { vanilla } from './vanilla';
import { type Data, isData } from './yaml';

/** Where a file of an ItemsAdder pack belongs. Packs may leave out the `assets` folder. */
export function itemsAdderAsset(path: string) {
  const [, before, space, folder, rest] = path.match(/^((?:.*\/)?contents\/[^/]+\/(?:resourcepack|resource_pack))\/([^/]+)\/(models|textures|sounds|font|lang|shaders)\/(.+)$/i)
    ?? path.match(/^((?:.*\/)?contents\/([^/]+))\/(models|textures|sounds|font|lang|shaders)\/(.+)$/i) ?? [];
  return rest ? { before, after: `assets/${space.toLowerCase()}/${folder.toLowerCase()}/${rest}` } : undefined;
}

const at = (data: unknown, path: string) => path.split('.').reduce<unknown>((value, key) => isData(value) ? value[key] : undefined, data);
/** Takes an option out, so that what stays behind is what was not converted. */
function take(data: Data, path: string): unknown {
  const keys = path.split('.');
  const last = keys.pop()!;
  const parent = keys.length ? at(data, keys.join('.')) : data;
  if (!isData(parent) || !(last in parent)) return undefined;
  const value = parent[last];
  delete parent[last];
  return value;
}
const takeText = (data: Data, ...paths: string[]) => {
  let found: string | undefined;
  for (const path of paths) {
    const value = take(data, path);
    if (found === undefined && (typeof value === 'string' || typeof value === 'number')) found = String(value);
  }
  return found;
};
const takeNumber = (data: Data, path: string) => {
  const value = Number(take(data, path) ?? NaN);
  return Number.isFinite(value) ? value : undefined;
};
/** The options that are left, such as `events.interact`. */
function left(data: Data, inside: string[] = [], depth = 2): string[] {
  return Object.entries(data).flatMap(([key, value]) => {
    const path = [...inside, key];
    if (!isData(value)) return [path.join('.')];
    if (depth > path.length) return left(value, path, depth);
    return hasValue(value) ? [path.join('.')] : [];
  });
}
const hasValue = (data: Data): boolean => Object.values(data).some((value) => !isData(value) || hasValue(value));
const texts = (value: unknown): string[] => Array.isArray(value) ? value.map(String) : value === undefined || value === null || isData(value) ? [] : [String(value)];
const copy = (value: unknown): unknown => Array.isArray(value) ? value.map(copy) : isData(value) ? Object.fromEntries(Object.entries(value).map(([key, each]) => [key, copy(each)])) : value;
const merge = (base: Data, over: Data): Data => {
  const both = copy(base) as Data;
  for (const [key, value] of Object.entries(over)) both[key] = isData(value) && isData(both[key]) ? merge(both[key], value) : copy(value);
  return both;
};
/** Leaves out what has no value. */
const some = (data: Data): Data | undefined => {
  const kept = Object.entries(data).filter(([, value]) => value !== undefined);
  return kept.length ? Object.fromEntries(kept) : undefined;
};
const round = (value: number) => Math.round(value * 1000) / 1000 || 0;

const colors: Record<string, string> = {
  0: 'black', 1: 'dark_blue', 2: 'dark_green', 3: 'dark_aqua', 4: 'dark_red', 5: 'dark_purple', 6: 'gold', 7: 'gray', 8: 'dark_gray', 9: 'blue',
  a: 'green', b: 'aqua', c: 'red', d: 'light_purple', e: 'yellow', f: 'white', k: 'obfuscated', l: 'bold', m: 'strikethrough', n: 'underlined', o: 'italic', r: 'reset',
};
/** `&aRuby` becomes `<green>Ruby`. */
export const miniMessage = (text: string) => text
  .replace(/[&§]x((?:[&§][0-9a-f]){6})/gi, (_, hex: string) => `<#${hex.replace(/[&§]/g, '')}>`)
  .replace(/[&§]#([0-9a-f]{6})/gi, '<#$1>')
  .replace(/[&§]([0-9a-fk-or])/gi, (_, code: string) => `<${colors[code.toLowerCase()]}>`);

const slots: Record<string, string> = { HEAD: 'HELMET', CHEST: 'CHESTPLATE', LEGS: 'LEGGINGS', FEET: 'BOOTS' };
/** The models that Minecraft swaps in while an item is used. ItemsAdder finds them by the end of their name. */
const states = [
  { material: 'SHIELD', ending: 'blocking' }, { material: 'FISHING_ROD', ending: 'cast' }, { material: 'TRIDENT', ending: 'throwing' },
  { material: 'CROSSBOW', ending: 'charged' }, { material: 'CROSSBOW', ending: 'firework' },
];

type Item = { space: string; id: string; name: string; data: Data; off: boolean };

export function readItemsAdder(files: ConfigFile[], resources: Resources, findings: Findings): Configs & { off: Set<string> } {
  const configs = { items: [] as [string, Data][], glyphs: [] as [string, Data][], recipes: new Map<string, [string, Data][]>(), off: new Set<string>() };
  const items: Item[] = [];
  const armors = new Map<string, Data>();
  const words = new Map<string, string>();
  const recipes: { space: string; type: string; id: string; recipe: Data }[] = [];
  const images: { space: string; id: string; image: Data }[] = [];
  const section = (value: unknown) => isData(value) ? Object.entries(value).filter((entry): entry is [string, Data] => isData(entry[1])) : [];

  for (const { path, entries } of files) {
    const file = Object.fromEntries(entries);
    const space = String(at(file, 'info.namespace') ?? 'itemsadder').toLowerCase();
    for (const [name, value] of entries) {
      if (name === 'info') continue;
      if (name === 'items') for (const [id, data] of section(value)) items.push({ space, id, name: id, data: copy(data) as Data, off: false });
      else if (name === 'armors_rendering' || name === 'legacy_armor_renderings' || name === 'equipments') for (const [id, armor] of section(value)) armors.set(`${space}:${id}`, copy(armor) as Data);
      else if (name === 'font_images') for (const [id, image] of section(value)) images.push({ space, id, image: copy(image) as Data });
      else if (name === 'recipes') for (const [type, list] of section(value)) for (const [id, recipe] of section(list)) recipes.push({ space, type, id, recipe: copy(recipe) as Data });
      else if (name === 'dictionary' && isData(value)) for (const [key, word] of Object.entries(value)) words.set(key, String(word));
      else findings.add('skipped', 'Parts of ItemsAdder that NacroPacks has no place for', `${name} in ${path}`);
    }
  }

  // Two namespaces can use the same ID. NacroPacks has no namespaces, so then they get theirs in front.
  const spaces = new Map<string, Set<string>>();
  for (const { space, id } of items) spaces.set(id, (spaces.get(id) ?? new Set()).add(space));
  const names = new Map<string, string>();
  for (const item of items) {
    if (spaces.get(item.id)!.size > 1) item.name = `${item.space}_${item.id}`;
    names.set(`${item.space}:${item.id}`, item.name);
  }
  /** `ruby:sword` and `sword` are items of the pack, `STONE` is one of Minecraft. */
  const reference = (text: string, space: string): Data => {
    if (text.startsWith('#')) return { tag: text.slice(1).includes(':') ? text.slice(1) : `minecraft:${text.slice(1)}` };
    const own = names.get(text) ?? names.get(`${space}:${text}`);
    if (own) return { nacro_item: own };
    const material = text.replace(/^minecraft:/i, '').toUpperCase();
    return vanilla.materials.includes(material) ? { minecraft_type: material } : { nacro_item: text.split(':').pop()! };
  };

  // An item can build on another one.
  const byName = new Map(items.map((item) => [`${item.space}:${item.id}`, item]));
  const whole = (item: Item, seen = new Set<Item>()): Data => {
    const base = item.data.variant_of;
    if (typeof base !== 'string' || seen.has(item)) return item.data;
    const parent = byName.get(base.includes(':') ? base : `${item.space}:${base}`);
    if (!parent) { findings.add('missing', 'An item builds on one that is not in the pack', `${item.name} on ${base}`); return item.data; }
    return merge(whole(parent, seen.add(item)), item.data);
  };

  for (const item of items) {
    if (item.data.template === true) continue;
    const { name, space } = item;
    const data = copy(whole(item)) as Data;
    for (const option of ['variant_of', 'template', 'resource.generate', 'resource.model_id', 'model_id']) take(data, option);
    if (take(data, 'enabled') === false) configs.off.add(name);
    const texture = (path: string) => (path.includes(':') ? path : `${space}:${path}`).replace(/\.png$/i, '');
    const modelName = (path: string) => (path.includes(':') ? path : `${space}:${path}`).replace(/\.json$/i, '');

    const out: Data = {};
    const title = takeText(data, 'name', 'display_name') ?? '';
    out.itemname = miniMessage(words.get(title) ?? (title || cleanId(item.id)));
    const armorName = takeText(data, 'equipment.id', 'specific_properties.armor.custom_armor');
    const slot = takeText(data, 'specific_properties.armor.slot', 'equipment.slot')?.toUpperCase();
    let material = takeText(data, 'material', 'resource.material')?.toUpperCase().replace(/^MINECRAFT:/, '');
    if (!material) {
      material = slot && slots[slot] ? `LEATHER_${slots[slot]}` : 'PAPER';
      if (armorName) findings.add('check', 'These name no base item, so we chose one. It decides the armor points', `${name}: ${material}`);
    }
    out.material = material;
    const lore = texts(take(data, 'lore'));
    if (lore.length) out.lore = lore.map((line) => miniMessage(words.get(line) ?? line));

    // How it looks.
    const pack: Data = {};
    const model = takeText(data, 'graphics.model', 'graphics.models.normal', 'resource.model_path');
    const given = [take(data, 'graphics.textures'), take(data, 'graphics.texture'), take(data, 'resource.textures'), take(data, 'resource.texture')].filter((value) => value !== undefined);
    const parent = takeText(data, 'graphics.parent');
    const block = take(data, 'specific_properties.block') ?? take(data, 'behaviours.block');
    if (model) pack.model = modelName(model);
    else if (given.length) {
      const list = texts(given[0]).map(texture);
      const wire = isData(block) && at(block, 'placed_model.type') === 'REAL_WIRE';
      if (isData(given[0])) Object.assign(pack, { parent_model: parent ?? 'item/generated', textures: Object.fromEntries(Object.entries(given[0]).map(([key, value]) => [key, texture(String(value))])) });
      else if (block && !wire && list.length === 6) {
        const order = ['down', 'east', 'north', 'south', 'up', 'west'];
        Object.assign(pack, { parent_model: 'block/cube', textures: Object.fromEntries(order.map((side, i) => [side, list.find((path) => path.endsWith(`_${side}`)) ?? list[i]])) });
      } else {
        const flat = /^(FISHING_ROD)$/.test(material) ? 'item/handheld_rod' : /_(SWORD|PICKAXE|AXE|SHOVEL|HOE)$/.test(material) ? 'item/handheld' : 'item/generated';
        pack.parent_model = parent ?? (block ? wire ? 'block/cross' : 'block/cube_all' : flat);
        if (list.length > 1 && !/^(BOW|CROSSBOW)$/.test(material)) pack.textures = list;
        else pack.texture = list[0];
      }
    }
    // The models for while it is used: the ones that are named, or else the ones with the right name.
    const kind = model ? 'model' : 'texture';
    const base = String(pack[kind] ?? '');
    const there = (path: string) => kind === 'model' ? resources.hasModel(path) : resources.hasTexture(path);
    const state = (ending: string) => {
      const named = takeText(data, `graphics.${kind}s.${ending}`);
      const path = named ? (kind === 'model' ? modelName : texture)(named) : `${base}_${ending}`;
      return base && (named || there(path)) ? path : undefined;
    };
    for (const { material: needed, ending } of states) {
      const path = material === needed ? state(ending) : undefined;
      if (path) pack[`${ending}_${kind}`] = path;
    }
    if (/^(BOW|CROSSBOW)$/.test(material)) {
      const pulling = [0, 1, 2].flatMap((n) => state(`pulling_${n}`) ?? state(String(n)) ?? []);
      if (pulling.length) pack[`pulling_${kind}s`] = pulling;
    }
    if (Object.keys(pack).length) out.Pack = pack;

    // What it does as an item.
    const enchantments: Data = {};
    for (const option of ['enchants', 'enchantments']) {
      const list = take(data, option);
      for (const [key, level] of isData(list) ? Object.entries(list) : texts(list).map((text) => { const [, key, level] = text.match(/^(.*?)(?::(\d+))?$/)!; return [key, Number(level ?? 1)] as const; })) enchantments[key.toLowerCase()] = level;
    }
    if (Object.keys(enchantments).length) out.Enchantments = enchantments;
    const flags = texts(take(data, 'item_flags'));
    if (flags.length) out.ItemFlags = flags;
    const color = takeText(data, 'specific_properties.armor.color', 'specific_properties.leather_horse_armor.color', 'specific_properties.potion.color');
    if (color) out.color = color.startsWith('#') || color.includes(',') ? color : `#${color}`;
    if (take(data, 'durability.unbreakable') === true) out.unbreakable = true;
    const components: Data = {};
    const durability = takeNumber(data, 'durability.max_durability') ?? takeNumber(data, 'durability.max_custom_durability');
    const stack = takeNumber(data, 'max_stack_size');
    const glint = take(data, 'glint');
    if (durability) components.max_damage = durability;
    else if (stack) components.max_stack_size = stack;
    if (typeof glint === 'boolean') components.enchantment_glint_override = glint;

    const modifiers: Data[] = [];
    const modify = (values: unknown, where: string) => {
      for (const [key, amount] of isData(values) ? Object.entries(values) : []) {
        modifiers.push({ attribute: key.replace(/([a-z])([A-Z])/g, '$1_$2').toUpperCase(), amount: Number(amount), operation: 'ADD_NUMBER', slot: where.toUpperCase() });
      }
    };
    for (const [where, values] of section(take(data, 'attribute_modifiers'))) modify(values, where);
    const wornIn = slot ?? Object.keys(slots).find((key) => material.endsWith(`_${slots[key]}`));
    if (wornIn) modify(take(data, 'equipment.slot_attribute_modifiers'), wornIn);
    if (modifiers.length) out.AttributeModifiers = modifiers;

    // What it looks like when it is worn.
    if (armorName) {
      const armor = armors.get(armorName.includes(':') ? armorName : `${space}:${armorName}`);
      const from = armorName.includes(':') ? armorName.split(':')[0] : space;
      const layer = (key: string) => typeof armor?.[key] === 'string' ? (armor[key].includes(':') ? armor[key] : `${from}:${armor[key]}`).replace(/\.png$/i, '') : undefined;
      const layers = some({ layer1: layer('layer_1'), layer2: layer('layer_2'), elytra: layer('elytra') ?? layer('wings') });
      if (layers) out.CustomArmor = { id: cleanId(armorName.split(':').pop()!), ...layers };
      else findings.add('missing', 'The armor that players see is not in the pack', `item ${name}: ${armorName}`);
      if (material === 'PAPER' && slot) components.equippable = { slot };
    }
    const wings = takeText(data, 'elytra.wings_texture');
    if (wings) out.CustomArmor = { id: cleanId(name), elytra: texture(wings) };
    if (take(data, 'behaviours.hat') === true) components.equippable = { slot: 'HEAD' };
    if (Object.keys(components).length) out.Components = components;

    // What it is when it is placed.
    const furniture = take(data, 'behaviours.furniture') ?? take(data, 'furniture');
    const sit = take(data, 'behaviours.furniture_sit');
    if (isData(block)) {
      const mechanic = readBlock(block, name, findings);
      if (mechanic) out.Mechanics = { custom_block: mechanic };
      report(block, 'block');
    } else if (furniture) {
      const settings = isData(furniture) ? furniture : {};
      const file = typeof pack.model === 'string' ? resources.model(pack.model) : undefined;
      out.Mechanics = { furniture: readFurniture(settings, isData(sit) ? sit : undefined, name, findings, file && resources.onHead(file)) };
      report(settings, 'furniture');
      if (isData(sit)) report(sit, 'furniture_sit');
    }
    report(data);
    configs.items.push([name, out]);

    function report(rest: Data, inside = '') {
      for (const option of left(rest)) findings.add('check', 'ItemsAdder settings that NacroPacks has no match for, so they were left out', `${name}: ${inside ? `${inside}.` : ''}${option}`);
    }
  }

  for (const { space, id, image } of images) {
    const path = takeText(image, 'path');
    if (!path) continue;
    const texture = (path.includes(':') ? path : `${space}:${path}`).replace(/\.png$/i, '');
    const height = takeNumber(image, 'scale_ratio') ?? resources.textureHeight(texture) ?? 8;
    const char = takeText(image, 'symbol');
    configs.glyphs.push([id, { texture, height, ascent: Math.min(height, takeNumber(image, 'y_position') ?? 8), ...char ? { char } : {} }]);
  }
  for (const { space, type, id, recipe } of recipes) readRecipe(type, id, recipe, (text) => reference(text, space), configs, findings);
  return configs;
}

const sounds = (value: unknown) => {
  const one = (name: string) => {
    const sound = at(value, `${name}.name`);
    return typeof sound === 'string' ? some({ sound, volume: at(value, `${name}.volume`), pitch: at(value, `${name}.pitch`) }) : undefined;
  };
  return some({ place: one('place'), break: one('break') });
};

function readBlock(block: Data, id: string, findings: Findings): Data | undefined {
  const type = String(take(block, 'placed_model.type') ?? 'REAL_NOTE').toUpperCase();
  const kinds: Record<string, string> = { REAL_NOTE: 'NOTEBLOCK', REAL: 'NOTEBLOCK', REAL_WIRE: 'STRINGBLOCK' };
  if (!kinds[type]) { findings.add('check', 'Blocks of a type that NacroPacks does not have. They became normal items', `${id}: ${type}`); return undefined; }
  if (take(block, 'enabled') === false) return undefined;
  const tool = texts(take(block, 'break_tools_whitelist'))[0]?.split(':').pop()?.replace(/^_/, '').split('_').pop()?.toUpperCase();
  const drops = take(block, 'drop_when_mined') !== false && take(block, 'cancel_drop') !== true;
  return some({
    type: kinds[type], hardness: takeNumber(block, 'hardness') ?? 2, light: takeNumber(block, 'light_level'), blast_resistance: takeNumber(block, 'blast_resistance'),
    blast_resistant: take(block, 'no_explosion') === true || undefined, block_sounds: sounds(take(block, 'sound')),
    drop: some({ silktouch: false, best_tool: tool && /^(AXE|PICKAXE|SWORD|SHOVEL|HOE)$/.test(tool) ? tool : undefined, loots: drops ? [{ nacro_item: id }] : [] }),
  });
}

/** How high the middle of an armor stand's head is above the floor, in blocks: its neck, and then half a head. */
const standHead = 1.4385 + headMiddle / 16;

/** The turn of a `head` position as the four numbers that furniture uses. */
function quaternion(angles: Vec) {
  const [a, b, c] = angles.map((angle) => angle * Math.PI / 360);
  const [sx, sy, sz, cx, cy, cz] = [Math.sin(a), Math.sin(b), Math.sin(c), Math.cos(a), Math.cos(b), Math.cos(c)];
  return [sx * cy * cz + cx * sy * sz, cx * sy * cz - sx * cy * sz, cx * cy * sz + sx * sy * cz, cx * cy * cz - sx * sy * sz].map(round).join(',');
}
const three = (value: unknown) => {
  const list = isData(value) ? [value.x, value.y, value.z] : undefined;
  return list?.every((each) => Number.isFinite(Number(each ?? 0))) ? list.map((each) => Number(each ?? 0)).join(',') : undefined;
};

function readFurniture(settings: Data, sit: Data | undefined, id: string, findings: Findings, onHead?: Display): Data {
  const entity = String(take(settings, 'entity') ?? '').toLowerCase();
  const legacy = String(take(settings, 'adjust_legacy_model') ?? '').toLowerCase();
  let properties: Data | undefined = some({
    display_transform: takeText(settings, 'display_transformation.transform'),
    translation: three(take(settings, 'display_transformation.translation')), scale: three(take(settings, 'display_transformation.scale')),
  });
  // ItemsAdder uses an armor stand when nothing is chosen.
  if (entity === 'armor_stand' || legacy === 'armor_stand' || !entity && !legacy && !properties) {
    // It was drawn on the head of an armor stand. NacroPacks shows the model itself in the middle of the block, so the
    // place it had there is worked out once.
    const head: Display | undefined = onHead ?? (entity || legacy ? { rotation: [0, 0, 0], translation: [0, 0, 0], scale: [1, 1, 1] } : undefined);
    if (head?.scale.every((size) => size !== 0)) {
      const translation = head.translation.map((value, i) => round(value / 16 * headScale + (i === 1 ? standHead - 0.5 : 0)));
      const scale = head.scale.map((value) => round(value * headScale));
      properties = some({
        translation: translation.some((value) => Math.abs(value) > 0.01) ? translation.join(',') : undefined,
        scale: scale.some((value) => Math.abs(value - 1) > 0.005) ? scale.join(',') : undefined,
        left_rotation: head.rotation.some(Boolean) ? quaternion(head.rotation) : undefined,
      });
    }
  } else if (legacy === 'item_frame') properties = { display_transform: 'FIXED', scale: '0.5,0.5,0.5', translation: '0,0,0', right_rotation: '0.707,0,0,-0.707' };
  else if (entity === 'item_frame') properties = { display_transform: 'FIXED' };

  const size = (name: string, normal: number) => takeNumber(settings, `hitbox.${name}`) ?? normal;
  const [width, height, length] = [size('width', 1), size('height', 1), size('length', 1)];
  const [x, y, z] = [size('width_offset', 0), size('height_offset', 0), size('length_offset', 0)];
  let hitbox: Data;
  if (take(settings, 'solid') === true) {
    // The offsets move the middle of the hitbox, which stands on the floor.
    const blocks = (count: number, offset: number, middle = true) => {
      const whole = Math.min(16, Math.max(1, Math.round(count)));
      return Array.from({ length: whole }, (_, i) => Math.round(offset - (middle ? (whole - 1) / 2 : 0)) + i);
    };
    const barriers = blocks(width, x).flatMap((a) => blocks(height, y, false).flatMap((b) => blocks(length, z).map((c) => [a, b, c].join(','))));
    if (barriers.length > 1) findings.add('check', 'Furniture of more than one block. Walk around it on your server to see if the solid part is in the right place', id);
    hitbox = { barriers };
  } else hitbox = { interactions: [`${x},${y},${z} ${width},${height}`] };

  const places = take(settings, 'placeable_on');
  const light = takeNumber(settings, 'light_level');
  const seat = sit && takeNumber(sit, 'sit_height');
  const drops = take(settings, 'drop_when_mined') !== false && take(settings, 'cancel_drop') !== true;
  return some({
    properties, hitbox,
    limited_placing: isData(places) ? { floor: places.floor !== false, wall: (places.walls ?? places.wall) === true, roof: places.ceiling === true } : undefined,
    lights: light ? { lights: [`0,${Math.min(15, Math.max(0, Math.round(height + y)))},0 ${light}`] } : undefined,
    seats: sit ? [`0,${round((seat ?? 0.6) - 0.6)},0`] : undefined,
    block_sounds: sounds(take(settings, 'sound')),
    drop: { silktouch: false, loots: drops ? [{ nacro_item: id }] : [] },
  })!;
}

function readRecipe(type: string, id: string, recipe: Data, reference: (text: string) => Data, configs: Configs, findings: Findings) {
  if (take(recipe, 'enabled') === false) { findings.add('skipped', 'Recipes that are turned off in the pack', id); return; }
  const item = (value: unknown): Data | undefined => {
    if (typeof value === 'string') return reference(value);
    if (!isData(value) || typeof (value.item ?? value.id) !== 'string') return undefined;
    const amount = Number(value.amount ?? value.quantity ?? 1);
    return { ...reference(String(value.item ?? value.id)), ...amount > 1 ? { amount } : {} };
  };
  const add = (kind: string, name: string, made: Data) => {
    if (Object.values(made).includes(undefined)) { findings.add('skipped', 'Recipes that we could not read', `${id} (${type})`); return; }
    const list = configs.recipes.get(kind);
    if (list) list.push([name, made]);
    else configs.recipes.set(kind, [[name, made]]);
  };
  const result = item(take(recipe, 'result'));
  const input = () => item(take(recipe, 'ingredient') ?? take(recipe, 'input'));
  if (/^(crafting_table|crafting|iaa_crafting|iaa_crafting_table)$/.test(type)) {
    const all = take(recipe, 'ingredients');
    const ingredients = Object.fromEntries((Array.isArray(all) ? all.map((each, i) => [String.fromCharCode(65 + i), each] as const) : Object.entries(isData(all) ? all : {})).map(([key, value]) => [key, item(value)]));
    const patterns = Object.keys(recipe).filter((key) => key.startsWith('pattern')).sort().map((key) => texts(take(recipe, key)));
    const complete = Object.keys(ingredients).length && !Object.values(ingredients).includes(undefined);
    if (take(recipe, 'shapeless') === true || !patterns.length) add('shapeless', id, { result, ingredients: complete ? ingredients : undefined });
    else patterns.forEach((rows, i) => {
      const shape = rows.map((row) => [...row].map((key) => key in ingredients ? key : '_').join(''));
      const used = Object.fromEntries(Object.entries(ingredients).filter(([key]) => shape.some((row) => row.includes(key))));
      add('shaped', i ? `${id}_${i + 1}` : id, { result, shape, ingredients: complete && Object.keys(used).length ? used : undefined });
    });
  } else if (type === 'cooking' || type === 'campfire_cooking') {
    const ovens: Record<string, string> = { FURNACE: 'furnace', BLAST_FURNACE: 'blasting', SMOKER: 'smoking', CAMPFIRE: 'campfire' };
    const machines = type === 'cooking' ? texts(take(recipe, 'machines')) : ['CAMPFIRE'];
    const from = input();
    const [experience, cookingTime] = [takeNumber(recipe, 'exp') ?? 0, takeNumber(recipe, 'cook_time') ?? 200];
    for (const machine of machines.length ? machines : ['FURNACE']) {
      if (ovens[machine.toUpperCase()]) add(ovens[machine.toUpperCase()], id, { result, input: from, cookingTime, experience });
      else findings.add('skipped', 'Recipes of a type that is not known', `${id} (${machine})`);
    }
  } else if (type === 'stonecutter') add('stonecutting', id, { result, input: input() });
  else if (type === 'smithing') add('smithing', id, { result, template: item(take(recipe, 'template')), base: item(take(recipe, 'base')), addition: item(take(recipe, 'addition')) });
  else if (type === 'brewing') add('brewing', id, { result, input: item(take(recipe, 'input')), ingredient: item(take(recipe, 'ingredient')) });
  else { findings.add('skipped', 'Recipes of a type that is not known', `${id} (${type})`); return; }
  for (const option of left(recipe)) findings.add('check', 'ItemsAdder settings that NacroPacks has no match for, so they were left out', `recipe ${id}: ${option}`);
}
