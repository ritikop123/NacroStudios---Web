// CraftEngine configs. Every option we know is moved to its new place, and what is left over is reported.
import { type Entry, readCraftEngineFiles } from './craftengine-config';
import { cleanId, isArmor, titled } from './ids';
import { componentNames, type ConfigFile, type Configs } from './nexo';
import { at, left, round, some, take, takeNumber, takeText, texts } from './options';
import type { Resources } from './resources';
import type { Findings } from './types';
import { vanilla } from './vanilla';
import { type Data, isData } from './yaml';

const noMatch = 'CraftEngine settings that NacroPacks has no match for, so they were left out';
const plainId = (text: string) => text.replace(/^minecraft:/, '');
const lists = (value: unknown): unknown[] => Array.isArray(value) ? value : value === undefined || value === null ? [] : [value];
/** `1,2,3`, `2` or a list, as three numbers. */
function three(value: unknown, otherwise = 0): [number, number, number] {
  const list = (Array.isArray(value) ? value : value === undefined || value === null ? [] : String(value).split(',')).map(Number);
  if (list.length === 1 && Number.isFinite(list[0])) return [list[0], list[0], list[0]];
  return list.length >= 3 && list.every(Number.isFinite) ? [list[0], list[1], list[2]] : [otherwise, otherwise, otherwise];
}
const join = (numbers: number[]) => numbers.map(round).join(',');
/** Behind and beside the furniture are the other way around in NacroPacks. */
const turned = ([x, y, z]: number[]) => [-x, y, -z];

type Tools = {
  resources: Resources; findings: Findings;
  /** An item of the pack, one of Minecraft, or a tag. */
  reference: (id: string) => Data;
  name: (id: string) => string | undefined;
};

export function readCraftEngine(files: ConfigFile[], resources: Resources, findings: Findings): Configs {
  const pack = readCraftEngineFiles(files, findings);
  const configs: Configs = { items: [], glyphs: [], recipes: new Map() };
  const full = ({ space, name }: Entry) => `${space}:${name}`;

  // NacroPacks has no namespaces. An ID that is in two of them gets its own in front.
  const own = pack.items.filter(({ space, name }) => space !== 'minecraft' || !vanilla.materials.includes(name.toUpperCase()));
  for (const entry of pack.items) if (!own.includes(entry)) findings.add('skipped', 'Changes to Minecraft’s own items. NacroPacks only makes new ones', full(entry));
  const same = new Map<string, Set<string>>();
  for (const { space, name } of own) same.set(cleanId(name), (same.get(cleanId(name)) ?? new Set()).add(space));
  const names = new Map(own.map((entry) => [full(entry), same.get(cleanId(entry.name))!.size > 1 ? `${cleanId(entry.space)}_${cleanId(entry.name)}` : cleanId(entry.name)]));
  const name = (id: string) => names.get(id) ?? names.get(`minecraft:${id}`);
  const tools: Tools = {
    resources, findings, name,
    reference: (id) => {
      if (id.startsWith('#')) return { tag: id.slice(1).includes(':') ? id.slice(1) : `minecraft:${id.slice(1)}` };
      const material = plainId(id).toUpperCase();
      return name(id) ? { nacro_item: name(id) } : vanilla.materials.includes(material) ? { minecraft_type: material } : { nacro_item: cleanId(id.split(':').pop()!) };
    },
  };
  const byId = (entries: Entry[]) => new Map(entries.map((entry) => [full(entry), entry.data]));
  const [equipments, furniture, blocks] = [byId(pack.equipments), byId(pack.furniture), byId(pack.blocks)];

  /** Names can be a word from the language files. */
  const translated = (text: string) => text.replace(/<(?:lang|l10n|i18n|tr|translate|translation)(?::[a-z_]+(?=:))?:['"]?([^>'"]+)['"]?>/gi, (all, word: string) => pack.lang.get(word) ?? all);
  const title = (text: unknown, id: string) => {
    if (typeof text !== 'string') return undefined;
    const shown = translated(text).replace(/^(<!i>|<!italic>|<i:false>|<italic:false>)+/, '');
    return shown.replace(/<(lang|l10n|i18n|tr|translate|translation):[^>]*>/gi, titled(id));
  };

  for (const entry of own) {
    if (!isData(entry.data)) { findings.add('skipped', 'Items without settings', full(entry)); continue; }
    const id = name(full(entry))!;
    const data = entry.data;
    const report = (rest: Data, inside = '') => { for (const option of left(rest)) findings.add('check', noMatch, `${id}: ${inside ? `${inside}.` : ''}${option}`); };
    const values = isData(data.data) ? data.data : {};
    delete data.data;
    const settings = isData(data.settings) ? data.settings : {};
    delete data.settings;
    // For old versions of the game, and for the menu of CraftEngine.
    for (const option of ['legacy_model', 'client_bound_material', 'client_bound_model', 'client_bound_data', 'custom_model_data', 'item_model', 'category', 'categories']) take(data, option);

    const out: Data = {};
    const [itemName, displayName, customName] = ['item_name', 'display_name', 'custom_name'].map((option) => title(take(values, option), id));
    if (customName && !itemName && !displayName) out.customname = customName;
    else out.itemname = itemName ?? displayName ?? titled(id);
    const material = plainId(takeText(data, 'material') ?? 'paper').toUpperCase();
    out.material = material;
    const lore = lists(take(values, 'lore')).flatMap((line) => isData(line) ? lists(line.content) : [line]).map((line) => translated(String(line)));
    if (lore.length) out.lore = lore;

    // How it looks.
    const texture = take(data, 'textures') ?? take(data, 'texture');
    const model = take(data, 'models') ?? take(data, 'model');
    const look = model !== undefined ? readModel(model, material, id, tools) : texture !== undefined ? positions(lists(texture).map(String), material, 'texture') : {};
    if (look.texture && !look.parent_model) look.parent_model = material === 'FISHING_ROD' ? 'item/handheld_rod' : /_(SWORD|PICKAXE|AXE|SHOVEL|HOE)$/.test(material) ? 'item/handheld' : 'item/generated';
    if (take(data, 'oversized_in_gui') === true) look.oversized_in_gui = true;

    // What it does as an item.
    const enchantments = take(values, 'enchantments') ?? take(values, 'enchantment');
    if (isData(enchantments)) out.Enchantments = Object.fromEntries(Object.entries(enchantments).flatMap(([key, level]) => isData(level) || Array.isArray(level) ? [] : [[plainId(key), level]]));
    if (take(values, 'unbreakable') === true) out.unbreakable = true;
    const color = take(values, 'dyed_color');
    if (color !== undefined) out.color = typeof color === 'number' ? `#${(color & 0xffffff).toString(16).padStart(6, '0')}` : String(color);
    const trim = [takeText(values, 'trim.material'), takeText(values, 'trim.pattern')];
    if (trim[0] && trim[1]) Object.assign(out, { trim_material: trim[0], trim_pattern: trim[1] });
    const operations: Record<string, string> = { add_value: 'ADD_NUMBER', add_multiplied_base: 'ADD_SCALAR', add_multiplied_total: 'MULTIPLY_SCALAR_1' };
    const modifiers = lists(take(values, 'attribute_modifiers') ?? take(values, 'attributes')).filter(isData).map((each) => ({
      attribute: plainId(String(each.type ?? each.attribute)).replace(/^(generic|player|zombie)\./, '').toUpperCase(), amount: each.amount,
      operation: operations[String(each.operation ?? 'add_value').toLowerCase()] ?? 'ADD_NUMBER', slot: String(each.slot ?? 'any').toUpperCase(),
    }));
    if (modifiers.length) out.AttributeModifiers = modifiers;

    const components: Data = {};
    for (const option of ['components', 'component']) {
      const given = values[option];
      for (const [key, value] of isData(given) ? Object.entries(given) : []) if (isData(given) && componentNames.has(plainId(key))) { components[plainId(key)] = value; delete given[key]; }
    }
    for (const option of ['max_damage', 'food', 'tooltip_style', 'equippable']) { const value = take(values, option); if (value !== undefined) components[option] = value; }
    const remainder = take(values, 'use_remainder');
    if (typeof remainder === 'string') components.use_remainder = tools.reference(remainder);
    if (isData(components.equippable)) {
      const { slot, ...rest } = components.equippable;
      components.equippable = { ...slot ? { slot: String(slot).toUpperCase() } : {}, ...rest };
    }

    // What it looks like when it is worn.
    const asset = takeText(settings, 'equipment.asset_id');
    const slot = takeText(settings, 'equipment.slot')?.toUpperCase();
    if (asset) {
      const armor = wornTextures(equipments.get(asset.includes(':') ? asset : `${entry.space}:${asset}`), resources);
      if (armor) out.CustomArmor = { id: cleanId(asset.split(':').pop()!), ...armor };
      else findings.add('missing', 'The armor that players see is not in the pack', `item ${id}: ${asset}`);
    }
    if (slot && !isArmor(material) && material !== 'ELYTRA' && !components.equippable) components.equippable = { slot };

    // What it is when it is placed.
    for (const behavior of [...lists(take(data, 'behavior')), ...lists(take(data, 'behaviors'))]) {
      const type = isData(behavior) ? plainId(String(behavior.type)).replace(/^craftengine:/, '') : String(behavior);
      if (isData(behavior) && /furniture_item$/.test(type)) {
        const given = typeof behavior.furniture === 'string' ? furniture.get(behavior.furniture.includes(':') ? behavior.furniture : `${entry.space}:${behavior.furniture}`) : behavior.furniture;
        if (isData(given)) out.Mechanics = { furniture: readFurniture(given, isData(behavior.rules) ? behavior.rules : {}, id, tools) };
        else findings.add('missing', 'Furniture that is not in the pack', `item ${id}: ${behavior.furniture}`);
      } else if (isData(behavior) && /block_item$/.test(type)) {
        const given = typeof behavior.block === 'string' ? blocks.get(behavior.block.includes(':') ? behavior.block : `${entry.space}:${behavior.block}`) : behavior.block;
        const block = isData(given) ? readBlock(given, id, look, tools) : undefined;
        if (block) out.Mechanics = { custom_block: block };
        else if (!isData(given)) findings.add('missing', 'Blocks that are not in the pack', `item ${id}: ${behavior.block}`);
      } else findings.add('check', noMatch, `${id}: behavior ${type}`);
    }

    if (Object.keys(look).length) out.Pack = look;
    if (Object.keys(components).length) out.Components = components;
    report(values, 'data');
    report(settings, 'settings');
    report(data);
    configs.items.push([id, out]);
  }

  const emojis = new Map(pack.emojis.flatMap(({ data }) => isData(data) && typeof data.image === 'string' ? [[data.image, data] as const] : []));
  for (const entry of pack.images) {
    const image = entry.data;
    if (!isData(image) || typeof image.file !== 'string') { findings.add('check', noMatch, `image ${full(entry)}`); continue; }
    const texture = (image.file.includes(':') ? image.file : `minecraft:${image.file}`).replace(/\.png$/i, '');
    const [rows, columns] = String(image.grid_size ?? '').split(',').map(Number);
    const height = Number(image.height ?? image.scale ?? image.scale_ratio ?? (resources.textureHeight(texture) ?? 8) / (rows || 1));
    const char = image.char ?? image.chars ?? image.unicode;
    const emoji = emojis.get(full(entry)) ?? emojis.get(`${full(entry)}:0:0`);
    configs.glyphs.push([cleanId(entry.name), some({
      texture, height, ascent: Math.min(height, Number(image.ascent ?? image.y_position ?? height - 1)),
      rows: columns ? rows : undefined, columns: columns || undefined, char: typeof char === 'string' ? char : undefined,
      placeholders: !columns && emoji ? lists(emoji.keywords ?? emoji.keyword).map(String) : undefined, permission: !columns && typeof emoji?.permission === 'string' ? emoji.permission : undefined,
      is_emoji: !columns && emoji ? true : undefined,
    })!]);
    if (columns && [...emojis.keys()].some((key) => key.startsWith(`${full(entry)}:`))) findings.add('check', 'Emojis that share one picture. The picture is there, but their names have to be set again', cleanId(entry.name));
  }
  for (const entry of pack.recipes) if (isData(entry.data)) readRecipe(cleanId(entry.name), entry.data, configs, tools);
  return configs;
}

/** A list of models or textures: the first is the normal one, the others are for while it is used. */
function positions(list: string[], material: string, kind: 'model' | 'texture'): Data {
  const [first, ...rest] = list;
  const look: Data = {};
  if (/^(BOW|CROSSBOW)$/.test(material) && rest.length >= 3) {
    look[`pulling_${kind}s`] = rest.slice(0, 3);
    if (rest[3]) look[`charged_${kind}`] = rest[3];
    if (rest[4]) look[`firework_${kind}`] = rest[4];
  } else if (material === 'FISHING_ROD' && rest[0]) look[`cast_${kind}`] = rest[0];
  else if (material === 'SHIELD' && rest[0]) look[`blocking_${kind}`] = rest[0];
  else if (material === 'ELYTRA' && rest[0]) look[`broken_${kind}`] = rest[0];
  else if (kind === 'texture' && rest.length && !/_SPEAR$|^TRIDENT$/.test(material)) return { textures: list };
  return { [kind]: first, ...look };
}

/** Reads a tree of models, as Minecraft has them since 1.21.4. */
function readModel(given: unknown, material: string, id: string, { resources, findings }: Tools): Data {
  if (Array.isArray(given) && given.every((each) => typeof each === 'string')) return positions(given, material, 'model');
  const look: Data = {};
  const branches = (tree: Data): Data[] => lists(tree.cases ?? tree.entries).filter(isData);
  /** The model that is shown when nothing special happens. */
  const normal = (tree: unknown, depth = 0): string | undefined => {
    if (typeof tree === 'string') return tree;
    if (!isData(tree) || depth > 20) return undefined;
    const path = tree.path ?? tree.base ?? (typeof tree.model === 'string' ? tree.model : undefined);
    if (typeof path === 'string') {
      if (isData(tree.generation)) resources.make(path, generated(tree.generation));
      return path;
    }
    return normal(tree.on_false ?? tree.fallback ?? lists(tree.models)[0] ?? branches(tree)[0]?.model ?? tree.model, depth + 1);
  };
  const pulling = (tree: unknown) => isData(tree) && tree.entries
    ? [tree.fallback, ...branches(tree).sort((a, b) => Number(a.threshold) - Number(b.threshold)).map(({ model }) => model)].flatMap((each) => normal(each) ?? []) : [normal(tree)].flatMap((each) => each ?? []);
  const bent = /^(BOW|CROSSBOW)$/.test(material);
  const walk = (tree: unknown, depth = 0) => {
    if (!isData(tree) || depth > 20) return;
    const type = plainId(String(tree.type ?? 'model'));
    const property = plainId(String(tree.property ?? ''));
    const unknown = () => findings.add('check', 'Models that change in a way NacroPacks does not have. The normal one is used', `${id}: ${property || type}`);
    if (tree.tints) findings.add('check', 'Models with a color that changes. Look at these on your server', id);
    if (type === 'condition') {
      const state = property === 'using_item' ? { SHIELD: 'blocking', TRIDENT: 'throwing' }[material] : property === 'fishing_rod/cast' ? 'cast' : property === 'broken' ? 'broken' : undefined;
      if (property === 'using_item' && bent) look.pulling_models = pulling(tree.on_true);
      else if (state) look[`${state}_model`] = normal(tree.on_true);
      else unknown();
      walk(tree.on_false, depth + 1);
    } else if (type === 'select') {
      if (property === 'charge_type') for (const { when, model } of branches(tree)) look[lists(when).includes('rocket') ? 'firework_model' : 'charged_model'] = normal(model);
      // NacroPacks shows armor trims by itself.
      else if (property !== 'trim_material') unknown();
      walk(tree.fallback, depth + 1);
    } else if (type === 'range_dispatch') {
      if (bent) look.pulling_models = branches(tree).flatMap(({ model }) => normal(model) ?? []);
      else unknown();
      walk(tree.fallback, depth + 1);
    } else if (type !== 'model') unknown();
  };
  const model = normal(given);
  walk(given);
  for (const [option, value] of Object.entries(look)) if (value === undefined) delete look[option];
  return model ? { model, ...look } : look;
}

/** A model that CraftEngine makes from a few settings. */
function generated(from: Data): Data {
  const display = isData(from.display) ? Object.fromEntries(Object.entries(from.display).flatMap(([place, value]) => isData(value)
    ? [[place, Object.fromEntries(Object.entries(value).map(([option, numbers]) => [option, three(numbers, option === 'scale' ? 1 : 0)]))]] : [])) : undefined;
  return some({ parent: from.parent, textures: from.textures, display })!;
}

function wornTextures(equipment: unknown, resources: Resources): Data | undefined {
  if (!isData(equipment)) return undefined;
  const layer = (kind: string) => {
    const [first] = lists(equipment[kind]);
    const text = isData(first) ? first.texture : first;
    if (typeof text !== 'string') return undefined;
    const [space, path] = text.includes(':') ? text.split(':') : ['minecraft', text];
    const name = path.replace(/\.png$/i, '');
    // The folder may be left out.
    const inside = `${space}:entity/equipment/${kind}/${name}`;
    return resources.hasTexture(inside) ? inside : `${space}:${name}`;
  };
  return some({ layer1: layer('humanoid') ?? layer('layer0'), layer2: layer('humanoid_leggings') ?? layer('layer1'), elytra: layer('wings') });
}

const readSounds = (sounds: unknown) => {
  const one = (what: string) => {
    const sound = at(sounds, what);
    return typeof sound === 'string' ? { sound } : isData(sound) ? some({ sound: sound.id ?? sound.name, volume: sound.volume, pitch: sound.pitch }) : undefined;
  };
  return some({ place: one('place'), break: one('break'), hit: one('hit'), step: one('step'), fall: one('fall') });
};

/** What drops, without the conditions. */
function readLoot(loot: unknown, id: string, { reference, findings }: Tools): Data[] {
  const found = new Map<string, Data>();
  const visit = (value: unknown, depth = 0) => {
    if (depth > 12) return;
    if (Array.isArray(value)) value.forEach((each) => visit(each, depth + 1));
    else if (isData(value)) {
      if (typeof value.item === 'string') {
        const count = Number(value.count ?? 1);
        found.set(value.item, { ...reference(value.item), ...count > 1 ? { amount: count } : {} });
        if (value.functions || value.conditions) findings.add('check', 'Drops that depend on something. They always drop now', id);
      }
      for (const option of ['pools', 'entries', 'children']) visit(value[option], depth + 1);
    }
  };
  visit(loot);
  if (found.size > 1) findings.add('check', 'Drops that depend on something. They always drop now', id);
  return [...found.values()];
}

function readFurniture(furniture: Data, ruled: Data, id: string, tools: Tools): Data {
  const { findings, name } = tools;
  const look = (text: string) => findings.add('check', text, id);
  const variants = ['variants', 'variant', 'placement'].map((option) => furniture[option]).find(isData) ?? {};
  const [place, variant] = ['ground', 'wall', 'ceiling'].map((each) => [each, variants[each]] as const).find((each): each is [string, Data] => isData(each[1])) ?? ['ground', Object.values(variants).find(isData) ?? {}];
  if (Object.keys(variants).length > 1) look('Furniture that looks different on the floor, the wall or the ceiling. It looks the same everywhere now');

  const elements = lists(variant.elements ?? variant.element).filter(isData);
  const element = elements.find((each) => typeof each.item === 'string' && /^(item_display)?$/.test(plainId(String(each.type ?? '')))) ?? {};
  if (elements.length > 1) look('Furniture made of several parts. Only the first one is shown');
  const shown = typeof element.item === 'string' ? name(element.item) : undefined;
  const transform = String(element.display_transform ?? element.display_context ?? 'NONE').toUpperCase();
  // CraftEngine measures from the floor, wall or ceiling, and NacroPacks from the middle of the block.
  const middle = { ground: [0, -0.5, 0], wall: [0, 0, -0.5], ceiling: [0, 0.5, 0] }[place] ?? [0, 0, 0];
  const position = turned(three(element.position));
  const translation = three(element.translation).map((value, i) => value + position[i] + (transform === 'NONE' ? middle[i] : 0));
  const scale = three(element.scale, 1);
  const rotation = String(element.rotation ?? '').split(',').map(Number);
  const number = (option: string) => Number(element[option]) || undefined;
  const brightness = isData(element.brightness) ? some({ block_light: element.brightness.block_light, sky_light: element.brightness.sky_light }) : undefined;
  if (transform !== 'NONE') look('Furniture that is shown like an item in a frame or on a head. Place it on your server to see if it looks right');
  else if (place !== 'ground') look('Furniture for the wall or the ceiling. Place it on your server to see if it is in the right spot');
  if (rotation.length === 1 && rotation[0] || number('yaw') || number('pitch')) look('Furniture that is turned by a few degrees. Place it on your server to see if it looks right');
  const billboard = String(element.billboard ?? 'FIXED').toUpperCase();
  const properties = some({
    display_transform: transform === 'NONE' ? undefined : transform,
    translation: translation.some((value) => Math.abs(value) > 0.001) ? join(translation) : undefined,
    scale: scale.some((value) => value !== 1) || transform === 'FIXED' ? join(scale) : undefined,
    left_rotation: rotation.length === 4 && rotation.every(Number.isFinite) ? rotation.join(',') : undefined,
    tracking_rotation: billboard === 'FIXED' ? undefined : billboard,
    shadow_radius: number('shadow_radius'), shadow_strength: number('shadow_radius') && number('shadow_strength'), brightness,
  });

  const [barriers, interactions, shulkers, seats]: string[][] = [[], [], [], []];
  for (const hitbox of lists(variant.hitboxes ?? variant.hitbox).filter(isData)) {
    const type = plainId(String(hitbox.type ?? 'interaction'));
    const spot = three(hitbox.position);
    const at = turned(spot);
    const [scale, peek] = [Number(hitbox.scale ?? 1) || 1, Number(hitbox.peek ?? 0) || 0];
    if (type === 'shulker') {
      const direction = String(hitbox.direction ?? 'up').toLowerCase();
      if (/^(up|down)$/.test(direction)) shulkers.push(`${join(at)} ${scale} ${round(1 + peek / 100)} ${direction.toUpperCase()}`);
      else {
        const step = { east: [1, 0, 0], west: [-1, 0, 0], north: [0, 0, 1], south: [0, 0, -1] }[direction] ?? [0, 0, 0];
        for (const n of peek >= 50 ? [0, 1] : [0]) barriers.push(turned(spot.map((value, i) => value + step[i] * n)).map((value) => Math.round(value) || 0).join(','));
      }
    } else {
      const size = lists(hitbox.scale).length && type === 'interaction' ? String(hitbox.scale).split(',').map(Number) : [];
      interactions.push(`${join(at)} ${hitbox.width ?? size[0] ?? 1},${hitbox.height ?? size[1] ?? size[0] ?? 1}`);
      if (type !== 'interaction') look('Furniture with a solid part that NacroPacks does not have. Players can click it, but walk through it');
    }
    for (const seat of lists(hitbox.seats ?? hitbox.seat)) seats.push(join(turned(three(isData(seat) ? seat.position : String(seat).split(' ')[0]))));
  }
  if (barriers.length > 1) look('Furniture of more than one block. Walk around it on your server to see if the solid part is in the right place');

  const rules = isData(ruled[place]) ? ruled[place] : isData(variant.rules) ? variant.rules : {};
  const known = ['ground', 'wall', 'ceiling'].some((each) => each in variants);
  const rest = Object.fromEntries(Object.entries(furniture).filter(([option]) => !/^(settings|variants?|placement|loots?|events?)$/.test(option)));
  for (const option of left(rest)) findings.add('check', noMatch, `${id}: furniture.${option}`);
  return some({
    item: shown && shown !== id ? shown : undefined, properties,
    hitbox: some({ barriers: barriers.length ? [...new Set(barriers)] : undefined, shulkers: shulkers.length ? shulkers : undefined, interactions: interactions.length ? interactions : undefined }),
    limited_placing: known ? { floor: 'ground' in variants, wall: 'wall' in variants, roof: 'ceiling' in variants } : undefined,
    restricted_rotation: /^four$/i.test(String(rules.rotation)) ? 'VERY_STRICT' : undefined,
    seats: seats.length ? seats : undefined, block_sounds: readSounds(at(furniture, 'settings.sounds')),
    drop: { silktouch: false, loots: readLoot(furniture.loot ?? furniture.loots, id, tools) },
  })!;
}

/** The six sides, or fewer pictures that are used for more of them. */
function cube(textures: string[]): Data {
  const [a, b, c, d] = textures;
  if (textures.length === 1) return { parent: 'minecraft:block/cube_all', textures: { all: a } };
  const slots = [['end', 'side'], ['bottom', 'side', 'top'], ['bottom', 'front', 'side', 'top']][textures.length - 2] ?? ['down', 'up', 'north', 'south', 'west', 'east'];
  // Pictures are matched by the end of their name first.
  const find = (slot: string, i: number) => textures.find((path) => path.endsWith(`_${slot}`)) ?? (slot === 'end' ? textures.find((path) => /_(top|bottom|end)$/.test(path)) : undefined) ?? [a, b, c, d, ...textures.slice(4)][i] ?? a;
  const ends = slots.length === 2 ? { end: find('end', 0), side: textures.find((path) => path !== find('end', 0)) ?? b } : Object.fromEntries(slots.map((slot, i) => [slot, find(slot, i)]));
  return { parent: `minecraft:block/${['cube_column', 'cube_bottom_top', 'orientable'][textures.length - 2] ?? 'cube'}`, textures: ends };
}

function readBlock(block: Data, id: string, look: Data, tools: Tools): Data | undefined {
  const { findings, resources } = tools;
  let state = block.state ?? block.states;
  if (isData(state) && (state.appearances || state.appearance || state.properties)) {
    findings.add('check', 'Blocks with more than one look, such as doors, stairs or crops. Only the first one is there', id);
    state = Object.values(isData(state.appearances) ? state.appearances : isData(state.appearance) ? state.appearance : {}).find(isData);
  }
  const auto = String(at(state, 'auto_state.type') ?? at(state, 'auto_state') ?? at(state, 'state') ?? 'solid').replace(/^minecraft:/, '').split('[')[0];
  const type = /tripwire|sapling|sugar_cane|cactus|vine|kelp|pressure_plate|^mushroom$/.test(auto) ? 'STRINGBLOCK' : /chorus/.test(auto) ? 'CHORUSBLOCK' : 'NOTEBLOCK';
  if (/leaves/.test(auto)) findings.add('check', 'Leaves become solid blocks', id);

  const given = at(state, 'model') ?? lists(at(state, 'models'))[0];
  const pictures = texts(at(given, 'textures') ?? at(given, 'texture') ?? at(state, 'textures') ?? at(state, 'texture'));
  const path = typeof given === 'string' ? given : isData(given) ? given.path ?? given.model : undefined;
  let model = typeof path === 'string' ? path : undefined;
  if (pictures.length) {
    model ??= pictures[0];
    resources.make(model, cube(pictures));
  } else if (model && isData(at(given, 'generation'))) resources.make(model, generated(at(given, 'generation') as Data));
  // An item without a look of its own is shown as its block.
  if (model && !look.model && !look.texture && !look.textures) look.model = model;

  const settings = isData(block.settings) ? block.settings : {};
  const tool = [...texts(settings.tags), ...texts(settings.correct_tools)].map((tag) => tag.match(/(pickaxe|shovel|hoe|axe|sword)s?$/)?.[1]).find(Boolean)?.toUpperCase();
  for (const behavior of [...lists(block.behavior), ...lists(block.behaviors)]) findings.add('check', noMatch, `${id}: block behavior ${isData(behavior) ? behavior.type : behavior}`);
  if (block.events ?? block.event) findings.add('check', noMatch, `${id}: block.events`);
  return some({
    type, model: model && model !== look.model ? model : undefined, hardness: Number(settings.hardness ?? 2), blast_resistance: settings.resistance === undefined ? undefined : Number(settings.resistance),
    light: Number(settings.luminance) || undefined, block_sounds: readSounds(settings.sounds),
    drop: some({ silktouch: false, best_tool: tool, loots: readLoot(block.loot ?? block.loots, id, tools) }),
  });
}

function readRecipe(id: string, recipe: Data, configs: Configs, { reference, findings }: Tools) {
  const type = plainId(String(take(recipe, 'type') ?? '')).replace(/^crafting_/, '').replace(/^smithing_transform$/, 'smithing');
  const kinds: Record<string, string> = {
    shaped: 'shaped', shapeless: 'shapeless', smelting: 'furnace', blasting: 'blasting', smoking: 'smoking', campfire_cooking: 'campfire', stonecutting: 'stonecutting', smithing: 'smithing', brewing: 'brewing',
  };
  if (!kinds[type]) { findings.add('skipped', 'Recipes of a type that is not known', `${id} (${type})`); return; }
  const item = (value: unknown): Data | undefined => {
    const all = Array.isArray(value) ? value : [value];
    if (all.length > 1) findings.add('check', 'Recipes that take one of several items. Only the first one is used', id);
    const [first] = all;
    if (typeof first === 'string') return reference(first);
    if (!isData(first)) return undefined;
    const name = first.id ?? first.item ?? lists(first.items)[0];
    const count = Number(first.count ?? first.amount ?? 1);
    return typeof name === 'string' ? { ...reference(name), ...count > 1 ? { amount: count } : {} } : undefined;
  };
  const result = item(take(recipe, 'result') ?? (type === 'brewing' ? take(recipe, 'output') : undefined));
  const given = take(recipe, 'ingredients') ?? take(recipe, 'ingredient') ?? take(recipe, 'reagent');
  let made: Data;
  if (type === 'shaped' || type === 'shapeless') {
    // A list in a shapeless recipe holds the ingredients one by one.
    const entries = isData(given) ? Object.entries(given) : lists(given).map((each, i) => [String.fromCharCode(65 + i), each] as const);
    const ingredients = Object.fromEntries(entries.map(([key, value]) => [key, item(value)]));
    const complete = entries.length && !Object.values(ingredients).includes(undefined) ? ingredients : undefined;
    made = type === 'shaped' ? { result, shape: texts(take(recipe, 'pattern')).map((row) => row.replace(/ /g, '_')), ingredients: complete } : { result, ingredients: complete };
  } else if (type === 'smithing') {
    made = { result, template: item(take(recipe, 'template_type') ?? take(recipe, 'template')), base: item(take(recipe, 'base')), addition: item(take(recipe, 'addition')) };
  } else if (type === 'brewing') made = { result, input: item(take(recipe, 'container') ?? take(recipe, 'input')), ingredient: item(given) };
  else {
    made = { result, input: item(given) };
    const experience = takeNumber(recipe, 'experience') ?? takeNumber(recipe, 'exp') ?? 0;
    if (type !== 'stonecutting') Object.assign(made, { cookingTime: takeNumber(recipe, 'time') ?? 200, experience });
  }
  if (Object.values(made).includes(undefined)) { findings.add('skipped', 'Recipes that we could not read', `${id} (${type})`); return; }
  for (const option of ['category', 'group', 'show_notification', 'merge_components', 'merge_enchantments', 'unlock_on_ingredient_obtained', 'unlock_on_join']) take(recipe, option);
  for (const option of left(recipe)) findings.add('check', noMatch, `recipe ${id}: ${option}`);
  const list = configs.recipes.get(kinds[type]);
  if (list) list.push([id, made]);
  else configs.recipes.set(kinds[type], [[id, made]]);
}
