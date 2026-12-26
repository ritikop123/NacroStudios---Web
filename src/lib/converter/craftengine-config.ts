// CraftEngine configs before they are read: options that depend on the Minecraft version, and templates with arguments.
import type { ConfigFile } from './nexo';
import { merge } from './options';
import type { Findings } from './types';
import { type Data, isData } from './yaml';

/** One entry of a config, such as an item. `space` is the first part of its ID. */
export type Entry = { space: string; name: string; path: string; data: unknown };

const sections: [RegExp, string][] = [
  [/^items?$/, 'items'], [/^equipments?$/, 'equipments'], [/^furniture$/, 'furniture'], [/^blocks?$/, 'blocks'], [/^recipes?$/, 'recipes'],
  [/^images?$/, 'images'], [/^emojis?$/, 'emojis'], [/^templates?$/, 'templates'], [/^(lang|languages?|translations?|l10n|localization|i18n|internationalization)$/, 'lang'],
];
const ignored = /^(categor(y|ies)|loots?|loot_sources?|vanilla_loots?|jukebox_songs?|sounds?|paintings?|global_variables?|damage_rules?|attributes?|equipment_sets?|attribute_operations?|block_state_mappings?|entit(y|ies)|skip_optimization|worldgen.*|(configured|placed)_features?)$/;
/** `items#swords` is the same section as `items`. */
const sectionOf = (key: string) => {
  const plain = key.split('#')[0].replace(/-/g, '_').toLowerCase();
  return sections.find(([name]) => name.test(plain))?.[1] ?? (ignored.test(plain) ? 'ignored' : undefined);
};

export function isCraftEngine({ path, entries }: ConfigFile) {
  const known = entries.filter(([key, value]) => isData(value) && sectionOf(key));
  return known.some(([, value]) => Object.keys(value as Data).some((id) => /^(\$\$|[a-z0-9_.-]+:)/.test(id))) || known.length > 0 && /(^|\/)configuration\//i.test(path);
}

// Options can be for some versions only, as in `$$>=1.21.4`. This is the version we choose them for.
const target = [1, 21, 11];
const compare = (text: string) => {
  const version = (text.match(/\d+/g) ?? []).map(Number);
  for (let i = 0; i < 3; i++) if ((version[i] ?? 0) !== target[i]) return target[i] - (version[i] ?? 0);
  return 0;
};
function forUs(spec: string) {
  const text = spec.split('#')[0];
  if (text.includes('~')) { const [from, to] = text.split('~'); return compare(from) >= 0 && compare(to) <= 0; }
  const difference = compare(text);
  if (text.startsWith('>=')) return difference >= 0;
  if (text.startsWith('<=')) return difference <= 0;
  return text.startsWith('>') ? difference > 0 : text.startsWith('<') ? difference < 0 : difference === 0;
}

/** Chooses between versions, and unfolds `a::b: 1` into `a: { b: 1 }`. */
function settle(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(settle);
  if (!isData(value)) return value;
  const all = Object.entries(value);
  if (all.length && all.every(([key]) => key.startsWith('$$'))) {
    const fits = all.filter(([key]) => key !== '$$fallback' && forUs(key.slice(2)));
    const chosen = (fits[fits.length - 1] ?? all.find(([key]) => key === '$$fallback'))?.[1];
    if (!fits.length || !fits.every(([, each]) => isData(each))) return settle(chosen);
  }
  let out: Data = {};
  for (const [key, each] of all) {
    if (key.startsWith('$$')) { const part = forUs(key.slice(2)) ? settle(each) : undefined; if (isData(part)) out = merge(out, part); continue; }
    const steps = key.split('::');
    out = merge(out, steps.reduceRight<Data>((inner, step, i) => ({ [step]: i === steps.length - 1 ? settle(each) : inner }), {}));
  }
  return out;
}

const stone = (type: string) => Object.fromEntries(['break', 'step', 'place', 'hit', 'fall'].map((what) => [what, `minecraft:block.${type}.${what}`]));
const hard = (hardness: number, resistance = hardness) => ({ hardness, resistance });
const drop = (item: string, count?: string) => ({ pools: [{ entries: [{ type: 'item', item, ...count ? { count } : {} }] }] });
/** What we need from the templates that come with CraftEngine. Packs use them without holding them. */
const builtin: Record<string, unknown> = {
  'loot_table/self': drop('${__NAMESPACE__}:${__ID__}'), 'loot_table/furniture': drop('${item}'), 'loot_table/basic': drop('${item}', '${count:-1}'),
  'loot_table/silk_touch': drop('${item}', '${count:-1}'), 'loot_table/door': drop('${__NAMESPACE__}:${__ID__}'), 'loot_table/slab': drop('${__NAMESPACE__}:${__ID__}'),
  'loot_table/ore': drop('${ore_drop}', '${ore_drop_count:-1}'),
  'hardness/none': hard(0), 'hardness/leaves': hard(0.2), 'hardness/glass': hard(0.3), 'hardness/stone': hard(1.5, 6), 'hardness/deepslate': hard(3, 6), 'hardness/obsidian': hard(50, 1200),
  'hardness/wool': hard(0.8), 'hardness/wood': hard(2), 'hardness/planks': hard(2, 3), 'hardness/button': hard(0.5), 'hardness/melon': hard(1),
  'settings/ore': { hardness: '${hardness:-3}', resistance: '${resistance:-3}', tags: ['minecraft:mineable/pickaxe'], sounds: stone('stone') },
  'settings/deepslate_ore': { hardness: '${hardness:-4.5}', resistance: '${resistance:-3}', tags: ['minecraft:mineable/pickaxe'], sounds: stone('deepslate') },
  'settings/wood': { ...hard(2), tags: ['minecraft:mineable/axe'], sounds: stone('wood') }, 'settings/planks': { ...hard(2, 3), tags: ['minecraft:mineable/axe'], sounds: stone('wood') },
  'settings/leaves': { ...hard(0.2), tags: ['minecraft:mineable/hoe'], sounds: stone('grass') }, 'settings/sapling': { ...hard(0), sounds: stone('grass') },
  'settings/solid_1x1x1': {}, 'settings/transparent_1x1x1': {},
  ...Object.fromEntries(['grass', 'wood', 'stone', 'deepslate', 'glass', 'sand', 'gravel', 'metal', 'snow', 'bamboo', 'vine', 'lantern', 'amethyst_block', 'crop'].map((type) => [`sound/${type}`, { sounds: stone(type) }])),
  ...Object.fromEntries(['leaves', 'wood', 'planks', 'wool', 'vine', 'carpet', 'coal', 'grass'].map((type) => [`burn_data/${type}`, {}])),
  'sound/stem_crop': { sounds: stone('wood') }, 'internal:destroy_stages': {}, rotatable_furniture_4: {}, rotatable_furniture_8: {}, rotatable_furniture_16: {}, rotatable_block: {},
};

type Arguments = Record<string, unknown>;
const words = /^(templates?|arguments|overrides|merges)$/;

/** Fills in templates. A pack that unfolds without end is stopped. */
class Templates {
  private left = 400_000;
  constructor(private own: Map<string, unknown>, private findings: Findings) {}

  fill(value: unknown, known: Arguments, where: string, depth = 0): unknown {
    if ((this.left -= 1) < 0 || depth > 60) throw new Error('its templates never end');
    if (typeof value === 'string') return this.text(value, known);
    if (Array.isArray(value)) return value.map((each) => this.fill(each, known, where, depth + 1));
    if (!isData(value)) return value;
    const names = value.template ?? value.templates;
    if (names === undefined || isData(names)) {
      return Object.fromEntries(Object.entries(value).map(([key, each]) => [String(this.text(key, known)), this.fill(each, known, where, depth + 1)]));
    }
    const all = isData(value.arguments) ? { ...known, ...this.fill(value.arguments, known, where, depth + 1) as Data } : known;
    let result: unknown;
    const add = (part: unknown) => { result = isData(result) && isData(part) ? merge(result, part) : Array.isArray(result) && Array.isArray(part) ? [...result, ...part] : part ?? result; };
    for (const name of Array.isArray(names) ? names : [names]) {
      const id = String(this.text(String(name), all));
      const found = this.own.get(id) ?? this.own.get(`minecraft:${id}`) ?? builtin[id.replace(/^default:/, '')];
      if (found === undefined) this.findings.add('check', 'Templates that are not in the pack. What they set is missing', `${where}: ${id}`);
      else add(this.fill(found, all, where, depth + 1));
    }
    const over = this.fill(value.overrides, all, where, depth + 1);
    if (isData(result) && isData(over)) result = { ...result, ...over };
    else if (over !== undefined) result = over;
    if (value.merges !== undefined) add(this.fill(value.merges, all, where, depth + 1));
    const rest = Object.entries(value).filter(([key]) => !words.test(key));
    if (rest.length) add(this.fill(Object.fromEntries(rest), all, where, depth + 1));
    return result;
  }

  /** `${name}` or `${name:-otherwise}`. When there is nothing else, the argument can be more than a text. */
  private text(text: string, known: Arguments): unknown {
    const whole = text.match(/^\$\{([^{}:]+)(?::-([^{}]*))?\}$/);
    if (whole) return known[whole[1]] ?? this.plain(whole[2]) ?? text;
    return text.replace(/\$\{([^{}:]+)(?::-([^{}]*))?\}/g, (all, name: string, otherwise?: string) => String(known[name] ?? this.plain(otherwise) ?? all));
  }
  private plain(text?: string) {
    if (text === undefined) return undefined;
    return /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : text.replace(/^'(.*)'$/, '$1');
  }
}

/** Options may be written with `-` or `_`. IDs keep what they have. */
const underscored = (value: unknown): unknown => Array.isArray(value) ? value.map(underscored) : isData(value)
  ? Object.fromEntries(Object.entries(value).map(([key, each]) => [key.includes(':') ? key : key.replace(/-/g, '_'), underscored(each)])) : value;

/** Every entry of the pack by section, complete and with the same spelling. */
export function readCraftEngineFiles(files: ConfigFile[], findings: Findings) {
  const raw: (Entry & { section: string })[] = [];
  const lang = new Map<string, string>();
  const templates = new Map<string, unknown>();
  const spaces = new Map<string, string>();
  for (const { path, entries } of files) {
    const space = entries.find(([key]) => key === 'namespace')?.[1];
    if (/(^|\/)pack\.ya?ml$/i.test(path) && typeof space === 'string') spaces.set(path.replace(/[^/]*$/, ''), space);
  }
  for (const { path, entries } of files) {
    const [, folder, name] = path.match(/^((?:.*\/)?([^/]+)\/)configuration\//i) ?? [];
    const home = spaces.get(folder ?? '') ?? name?.toLowerCase().replace(/[^a-z0-9_.-]+/g, '_') ?? 'minecraft';
    for (const [key, value] of Object.entries(settle(Object.fromEntries(entries.map(([key, value], i) => [sectionOf(key) ? `${key}#${i}` : key, value]))) as Data)) {
      const section = sectionOf(key);
      if (/^config[_-]factor(y|ies)/.test(key)) { findings.add('check', 'Items that a CraftEngine config_factory makes. These are not converted', path); continue; }
      if (!section || !isData(value)) { if (!/(^|\/)pack\.ya?ml$/i.test(path)) findings.add('skipped', 'Parts of CraftEngine that NacroPacks has no place for', `${key.replace(/#\d+$/, '')} in ${path}`); continue; }
      if (section === 'ignored') { findings.add('skipped', 'Parts of CraftEngine that NacroPacks has no place for', `${key.split('#')[0]} in ${path}`); continue; }
      if (section === 'lang') {
        // English when there is any, otherwise the first language.
        for (const [language, list] of Object.entries(value)) for (const [word, text] of isData(list) ? Object.entries(list) : []) if (/^en(_us)?$/i.test(language) || !lang.has(word)) lang.set(word, String(text));
        continue;
      }
      for (const [id, data] of Object.entries(value)) {
        const [, own, rest] = id.match(/^([^:]+):(.+)$/) ?? [undefined, home, id];
        if (section === 'templates') templates.set(`${own}:${rest}`, data);
        else raw.push({ section, space: own, name: rest, path, data });
      }
    }
  }
  const filler = new Templates(templates, findings);
  const found: Record<string, Entry[]> = { items: [], equipments: [], furniture: [], blocks: [], recipes: [], images: [], emojis: [] };
  for (const { section, ...entry } of raw) {
    try {
      found[section].push({ ...entry, data: underscored(filler.fill(entry.data, { __NAMESPACE__: entry.space, __ID__: entry.name }, entry.name)) });
    } catch (error) {
      findings.add('error', 'These could not be read, so they were left out', `${entry.space}:${entry.name}: ${(error as Error).message}`);
    }
  }
  return { ...found, lang } as { items: Entry[]; equipments: Entry[]; furniture: Entry[]; blocks: Entry[]; recipes: Entry[]; images: Entry[]; emojis: Entry[]; lang: Map<string, string> };
}
