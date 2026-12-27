// Nexo configs: what they hold, and how they become NacroPacks configs. The two are nearly the same.
import { isCraftEngine } from './craftengine-config';
import type { Findings } from './types';
import { type Data, isData } from './yaml';

export type ConfigFile = { path: string; entries: [string, unknown][] };
export type Configs = { items: [string, Data][]; glyphs: [string, Data][]; recipes: Map<string, [string, Data][]> };

export const recipeTypes = ['shaped', 'shapeless', 'furnace', 'blasting', 'smoking', 'campfire', 'stonecutting', 'smithing', 'brewing', 'anvil', 'crafter', 'transmute'];

export function hasKey(value: unknown, name: string): boolean {
  if (Array.isArray(value)) return value.some((each) => hasKey(each, name));
  return isData(value) && Object.entries(value).some(([key, each]) => key === name || hasKey(each, name));
}

export type Format = 'nexo' | 'oraxen' | 'craftengine' | 'itemsadder';
export function formatOf(file: ConfigFile): Format | undefined {
  const { path, entries } = file;
  const value = Object.fromEntries(entries);
  if (hasKey(value, 'nexo_item')) return 'nexo';
  if (isData(value.info) && typeof value.info.namespace === 'string') return 'itemsadder';
  if (isCraftEngine(file)) return 'craftengine';
  if (hasKey(value, 'oraxen_item')) return 'oraxen';
  const items = entries.map(([, item]) => item).filter(isData).filter((item) => isData(item.Pack) || isData(item.Mechanics) || isData(item.Components));
  // Emojis look the same for both plugins, so there only the folder tells.
  if (!items.length) return hasGlyphs(file) ? /(^|\/)oraxen\//i.test(path) ? 'oraxen' : /(^|\/)nexo\//i.test(path) ? 'nexo' : undefined : undefined;
  // Oraxen writes its items the same way, with a few options of its own.
  const oraxen = /(^|\/)oraxen(\/|$)/i.test(path) || items.some((item) => 'displayname' in item || (isData(item.Pack) && 'generate_model' in item.Pack));
  return oraxen ? 'oraxen' : 'nexo';
}

const folder = (path: string, name: string) => new RegExp(`(^|/)${name}(/|\\.ya?ml$)`, 'i').test(path);
const isRecipe = (entry: Data) => 'result' in entry && ['ingredients', 'input', 'shape', 'base', 'ingredient', 'addition'].some((key) => key in entry);
const isItem = (entry: Data) => ['Pack', 'Mechanics', 'Components', 'material', 'itemname', 'displayname', 'template'].some((key) => key in entry);
const isGlyph = (entry: Data) => 'texture' in entry && ['ascent', 'height', 'char', 'rows'].some((key) => key in entry);

export const hasGlyphs = ({ entries }: ConfigFile) => entries.some(([, entry]) => isData(entry) && isGlyph(entry));

function recipeType(path: string, entry: Data) {
  const named = recipeTypes.find((type) => folder(path, type));
  if (named) return named;
  if ('shape' in entry) return 'shaped';
  return 'ingredients' in entry ? 'shapeless' : undefined;
}

/** Sorts the entries of every file into items, glyphs and recipes, and reports the rest. */
export function sortConfigs(files: ConfigFile[], findings: Findings): Configs {
  const configs: Configs = { items: [], glyphs: [], recipes: new Map() };
  for (const { path, entries } of files) {
    const inside = folder(path, 'recipes') ? 'recipe' : folder(path, 'glyphs') ? 'glyph' : folder(path, 'items') ? 'item' : undefined;
    let used = 0;
    const strays: string[] = [];
    for (const [id, entry] of entries) {
      const kind = !isData(entry) ? undefined : inside ?? (isRecipe(entry) ? 'recipe' : isItem(entry) ? 'item' : isGlyph(entry) ? 'glyph' : undefined);
      if (!kind || !isData(entry)) { strays.push(id); continue; }
      if (kind === 'recipe') {
        const type = recipeType(path, entry);
        if (!type) { findings.add('skipped', 'Recipes of a type that is not known', `${id} in ${path}`); continue; }
        const list = configs.recipes.get(type);
        if (list) list.push([id, entry]);
        else configs.recipes.set(type, [[id, entry]]);
      } else if (kind === 'glyph') configs.glyphs.push([id, entry]);
      else configs.items.push([id, entry]);
      used += 1;
    }
    // settings.yml and the like: the server has its own.
    if (!used) findings.add('skipped', 'Config files without items, glyphs or recipes', path);
    else for (const id of strays) findings.add('skipped', 'Entries that are not an item, glyph or recipe', `${id} in ${path}`);
  }
  return configs;
}

const set = (text: string) => new Set(text.split(' '));
const options: Record<string, Set<string>> = {
  '': set('material itemname customname lore color trim_material trim_pattern excludeFromInventory excludeFromCommands injectId no_auto_update unbreakable template templates Pack Mechanics Components ItemFlags AttributeModifiers Enchantments StoredEnchantments PotionEffects PersistentData CustomArmor ItemModel mmoitem crucible crucible_id key'),
  Pack: set('model parent_model parent texture textures custom_model_data bbmodel particle blocking_model blocking_texture broken_model broken_texture cast_model cast_texture charged_model charged_texture composite_models composite_textures damaged_models damaged_textures dyeable_model dyeable_texture firework_model firework_texture throwing_model throwing_texture pulling_models pulling_textures hand_swap_animation oversized_in_gui swap_animation_scale CustomArmor'),
  Mechanics: set('furniture custom_block armor_effects backpack commands custom harvesting itemtype misc repair smelting soulbound trident'),
  Components: set('attack_range blocks_attacks break_sound camera_overlay consumable custom_data custom_model_data damage_resistant damage_type death_protection dispensable durability dye enchantable enchantment_glint_override equippable fire_resistant food glider hide_additional_tooltip hide_tooltip instrument item_model jukebox_playable kinetic_weapon max_damage max_stack_size minimum_attack_charge painting_variant piercing_weapon profile rarity repairable swing_animation tool tooltip_display tooltip_style unset_components use_cooldown use_effects use_remainder weapon'),
  'Mechanics.furniture': set('beds blast_resistance block_sounds blocklocker clickActions connectable display_name door drop evolution farmland_required furniture_dye hardness hitbox interactions item item_model jukebox light lights limited_placing modelengine_id placements preview_placement properties restricted_rotation rotatable seats states storage text_entities barriers type waterloggable'),
  'Mechanics.custom_block': set('type custom_variation model blast_resistance blast_resistant beacon_base_block block_sounds blocklocker breakable can_ignite clickActions directional drop hardness immovable instrument is_falling is_tall light limited_placing log_strip placeable_on_water random_place require_supporting sapling stackable storage tool_types'),
};
export const componentNames = options.Components;
const at = (item: Data, path: string) => path.split('.').filter(Boolean).reduce<unknown>((value, key) => isData(value) ? value[key] : undefined, item);

/** Options we have not seen in NacroPacks. They are kept, and the visitor is asked to look at them. */
export function unknownOptions(item: Data) {
  return Object.entries(options).flatMap(([path, names]) => {
    const section = at(item, path);
    return isData(section) ? Object.keys(section).filter((key) => !names.has(key) && !/^nexo_/.test(key)).map((key) => path ? `${path}.${key}` : key) : [];
  });
}

/** Whether the text at this place in a config is the ID of an item. */
function isReference(path: string[]) {
  const key = path[path.length - 1];
  const parent = path[path.length - 2];
  if (['nexo_item', 'nacro_item', 'next_stage', 'parent_block', 'stripped_log', 'templates'].includes(key)) return true;
  // In smithing recipes `template` is an ingredient, and then it is not a text.
  if (key === 'template') return true;
  if (parent === 'directional' || parent === 'connectable') return key !== 'type' && key !== 'directional_type';
  return key === 'item' && parent === 'furniture';
}

export type Convert = {
  /** Old IDs and the IDs they have now. */
  ids: Map<string, string>;
  /** Called with every item ID that is used, as it was in the pack. */
  used?: (id: string, path: string) => void;
  /** Called with what may still need a look. */
  doubt?: (what: string, path: string) => void;
};

/** A copy of a config with `nexo_item` renamed and every changed ID updated. */
export function convert(value: unknown, how: Convert, path: string[] = []): unknown {
  if (Array.isArray(value)) return value.map((each) => convert(each, how, path));
  if (isData(value)) {
    return Object.fromEntries(Object.entries(value).flatMap(([key, each]) => {
      if (key === 'nexo_item' && 'nacro_item' in value) return [];
      if (key.startsWith('nexo_') && key !== 'nexo_item') how.doubt?.(`${key} is a Nexo option`, [...path, key].join('.'));
      return [[key === 'nexo_item' ? 'nacro_item' : key, convert(each, how, [...path, key])]];
    }));
  }
  if (typeof value !== 'string') return value;
  if (isReference(path)) {
    how.used?.(value, path.join('.'));
    return how.ids.get(value) ?? value;
  }
  const now = how.ids.get(value);
  if (now !== undefined && now !== value && !/^(itemname|customname|lore|title|text|type|key|group)$/.test(path[path.length - 1])) {
    how.doubt?.(`still says ${value}, which is now called ${now}`, path.join('.'));
  }
  return value;
}
