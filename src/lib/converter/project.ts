// One opened pack: finds out what it is, lists its items, and writes the zip for NacroPacks.
import { archiveKind, type Entry, newBudget, openArchive, type Unrar } from './archive';
import { onBack } from './back';
import { readCraftEngine } from './craftengine';
import { cleanId, guessMaterial, idProblems, isArmor, isTool, titled, validMaterial, withKind, wornFindings, wornOnBack, words } from './ids';
import { itemsAdderAsset, readItemsAdder } from './itemsadder';
import { hasMenu, menuImages, readyMenus } from './menus';
import { type ConfigFile, type Configs, convert, formatOf, hasGlyphs, sortConfigs, unknownOptions } from './nexo';
import { oraxenAsset, readOraxen } from './oraxen';
import { readme } from './readme';
import { fullName, Resources, tooltipParts } from './resources';
import { onFloor, standing } from './stand';
import { type Analysis, type Box, type Display, type Emoji, type Finding, Findings, type First, type Kind, PackError, type PackType, type Preview, type Report, type Row, type Shown } from './types';
import { vanilla } from './vanilla';
import { type Data, isData, readYaml, writeYaml } from './yaml';
import { writeZip, type ZipFile } from './zip';

const isYaml = (path: string) => /\.ya?ml$/i.test(path);
const isArchive = (path: string) => /\.(zip|rar|7z)$/i.test(path);
/** Splits a path at its `assets` folder. */
const assetPath = (path: string) => {
  const [, before, after] = path.match(/^(.*?)(?<![^/])(assets\/[^/]+\/.+)$/i) ?? [];
  return after ? { before: before.replace(/\/$/, ''), after: after.replace(/^assets/i, 'assets') } : oraxenAsset(path) ?? itemsAdderAsset(path);
};
const shared = (a: string, b: string) => {
  const [one, two] = [a.split('/'), b.split('/')];
  let n = 0;
  while (n < one.length && one[n] === two[n]) n += 1;
  return n;
};

const kindOf = (item: Data): Kind => {
  const mechanics = isData(item.Mechanics) ? item.Mechanics : {};
  const components = isData(item.Components) ? item.Components : {};
  const material = String(item.material ?? '').toUpperCase();
  if (item.template === true) return 'template';
  if (isData(mechanics.furniture)) return 'furniture';
  if (isData(mechanics.custom_block)) return 'block';
  if (isData(components.equippable) || isArmor(material)) return 'armor';
  return isTool(material) ? 'tool' : 'item';
};
/** The other plugins have no type for things on the back, so wings and the like get one here, as in a pack with only models. */
function withWorn(row: Row, off?: Set<string>): Row {
  const worn = row.kind === 'item' && (row.elytra ? 'elytra' : wornOnBack(row.id) && 'back');
  return { ...worn ? withKind(row, worn) : row, keep: !off?.has(row.id) };
}
/** Which option holds the name that players see. */
const nameKey = (item: Data) => typeof item.itemname !== 'string' && typeof item.customname === 'string' ? 'customname' : 'itemname';
const furniture = (id: string, properties?: Data): Data => ({ ...properties && { properties }, hitbox: { barriers: ['0,0,0'] }, drop: { silktouch: false, loots: [{ nacro_item: id }] } });

const plugins: Record<PackType, string> = { nexo: 'Nexo', oraxen: 'Oraxen', craftengine: 'CraftEngine', itemsadder: 'ItemsAdder', models: '', tooltips: '', menus: '' };
/** Folders and files whose name says nothing about the pack. */
const common = /^(plugins?|files|nexo|oraxen|nacropacks|itemsadder|craftengine|configs|pack|packs|resource ?_?packs?|resources|configuration|contents?|items|recipes|glyphs|external_packs|download.*|overlay.*|\d[\d._]*)$/i;

/** The folder of a plugin that a path is in. */
const pluginOf = (path: string) => path.toLowerCase().split('/').find((part) => /^(nexo|oraxen|craftengine|itemsadder)$/.test(part));
const emojiOf = ([id, glyph]: [string, Data], key: number): Emoji => {
  const typed = [glyph.placeholders, glyph.placeholder].map(strings).find((list) => list.length) ?? [];
  const permission = typeof glyph.permission === 'string' ? glyph.permission : undefined;
  return { key, id, typed: typed.join(', '), chat: glyph.is_emoji === true || typed.length > 0, permission, before: permission, keep: true };
};

/** What a row was made from. */
type Source = { row: Row; item?: Data; model?: string; texture?: string };

export class Project {
  private constructor(
    readonly type: PackType, readonly name: string, private resources: Resources, private configs: Configs,
    private sources: Source[], private findings: Finding[],
  ) {}

  static async open(bytes: Uint8Array<ArrayBuffer>, fileName: string, unrar: Unrar): Promise<Project> {
    const findings = new Findings();
    const budget = newBudget();
    let entries: Entry[] = [];
    const add = (opened: Awaited<ReturnType<typeof openArchive>>, folder = '') => {
      for (const path of opened.unsafe) findings.add('skipped', 'Files with an unsafe path, which were ignored', path.slice(0, 200));
      entries = entries.concat(opened.entries.map((entry) => folder ? { ...entry, path: `${folder}/${entry.path}` } : entry));
    };
    add(await openArchive(bytes, budget, unrar));
    if (!entries.length) throw new PackError('empty');

    // Packs are often wrapped again, for example a zip that only holds a RAR.
    const unpack = async (which: (path: string) => boolean) => {
      const inside = entries.filter(({ path }) => isArchive(path) && which(path));
      entries = entries.filter((entry) => !inside.includes(entry));
      for (const { path, read } of inside) {
        const data = read();
        if (archiveKind(data) === '7z') throw new PackError('sevenZip', path);
        add(await openArchive(data, budget, unrar), path.replace(/\.\w+$/, ''));
      }
      return inside.length > 0;
    };
    const read = new Set<string>();
    const files: ConfigFile[] = [];
    const broken: string[] = [];
    const recognise = () => {
      for (const { path, read: bytesOf } of entries) {
        if (!isYaml(path) || read.has(path) || assetPath(path)) continue;
        read.add(path);
        try {
          files.push({ path, entries: readYaml(new TextDecoder().decode(bytesOf())) });
        } catch (error) {
          if (error instanceof PackError) throw error;
          broken.push(`${path}: ${(error as Error).message}`);
        }
      }
      const formats = new Map(files.map((file) => [file, formatOf(file)]));
      const has = (format: string) => [...formats.values()].includes(format as never);
      for (const type of ['nexo', 'oraxen', 'craftengine', 'itemsadder'] as const) {
        const mine = (file: ConfigFile) => formats.get(file) === type || !formats.get(file) && type !== 'itemsadder';
        if (has(type)) return { type, files: files.filter(mine), others: files.filter((file) => formats.get(file) && !mine(file)) };
      }
      if (files.some(hasGlyphs)) return { type: 'nexo' as const, files, others: [] };
      return entries.some(({ path }) => assetPath(path)) ? { type: 'models' as const, files: [], others: [] } : undefined;
    };
    let found = recognise();
    for (let depth = 0; !found && depth < 2 && await unpack(() => true); depth++) found = recognise();
    if (!found) throw new PackError('unsupported', broken[0]);
    if (found.type === 'nexo' || found.type === 'oraxen') await unpack((path) => /(^|\/)external_packs\//i.test(path));
    for (const problem of broken) findings.add('error', 'This YAML file has a mistake in it and was left out', problem);
    for (const { path } of found.others) findings.add('skipped', `Configs for another plugin. The ${plugins[found.type]} ones were used`, path);

    // The assets closest to the configs come first, then the ones that are least deep.
    const home = found.files.find((file) => formatOf(file) === found.type)?.path ?? '';
    // A pack for several plugins holds its files once for each of them, in the folder of that plugin.
    const own = pluginOf(home) === found.type && entries.some(({ path }) => assetPath(path) && pluginOf(path) === found.type) ? found.type : undefined;
    const places = new Map<string, { entry: Entry; path: string }[]>();
    for (const entry of entries) {
      const asset = assetPath(entry.path);
      if (!asset || own && (pluginOf(entry.path) ?? own) !== own || found.type !== 'oraxen' && found.type !== 'models' && oraxenAsset(entry.path)) {
        if (!isYaml(entry.path)) findings.add('skipped', 'Not needed on the server, so left out', entry.path);
        continue;
      }
      const list = places.get(asset.before);
      if (list) list.push({ entry, path: asset.after });
      else places.set(asset.before, [{ entry, path: asset.after }]);
    }
    const order = [...places.keys()].sort((a, b) => shared(b, home) - shared(a, home) || a.split('/').length - b.split('/').length || a.localeCompare(b));
    const resources = new Resources(findings);
    for (const place of order) resources.add(places.get(place)!);

    const base = fileName.replace(/\.\w+$/, '').replace(/[ _-]*\(\d+\)$/, '');
    const folders = (order[0] ?? home).split('/').slice(0, order.length ? undefined : -1).reverse();
    const config = home.split('/').pop()!.replace(/\.\w+$/, '');
    const name = folders.find((part) => part && !common.test(part)) ?? (common.test(base) && config && !common.test(config) ? config : base);
    const itemsAdder = found.type === 'itemsadder' ? readItemsAdder(found.files, resources, findings) : undefined;
    const configs = itemsAdder ?? (found.type === 'craftengine' ? readCraftEngine(found.files, resources, findings)
      : found.type === 'oraxen' ? readOraxen(sortConfigs(found.files, findings), resources, findings) : sortConfigs(found.files, findings));
    readyMenus(resources, configs.glyphs, findings);
    const sources = found.type === 'models' ? modelRows(resources, findings) : nexoRows(configs, resources, findings);
    if (found.type !== 'nexo' && found.type !== 'models') for (const source of sources) source.row = withWorn(source.row, itemsAdder?.off);
    const menus = !sources.length && !configs.glyphs.length && !configs.recipes.size;
    if (menus && !hasMenu(resources)) throw new PackError('unsupported');
    const tooltips = resources.tooltips();
    for (const { row } of sources) if (row.tooltip && !row.tooltip.startsWith('minecraft:') && !tooltips.includes(row.tooltip)) findings.add('missing', `The tooltip ${row.tooltip} is not in the pack`, `item ${row.id}`);
    for (const style of tooltips) for (const part of tooltipParts(style)) if (!resources.hasTexture(part)) findings.add('missing', `The texture ${part} is not in the pack`, `tooltip ${style}`);
    return new Project(menus ? 'menus' : sources.length && sources.every(({ row }) => row.bare) ? 'tooltips' : found.type, name, resources, configs, sources, findings.list());
  }

  private emojis() { return this.configs.glyphs.map(emojiOf); }

  private summary(rows: Row[], emojis: Emoji[]) {
    const count = (extension: RegExp) => [...this.resources.files.keys()].filter((path) => extension.test(path)).length;
    return {
      items: rows.filter(({ keep }) => keep).length, glyphs: emojis.filter(({ keep }) => keep).length,
      recipes: [...this.configs.recipes.values()].reduce((sum, list) => sum + list.length, 0),
      models: count(/\/models\/.+\.json$/i), textures: count(/\/textures\/.+\.(png|gif)$/i),
    };
  }

  analysis(): Analysis {
    const rows = this.sources.map(({ row }) => row);
    const emojis = this.emojis();
    return { type: this.type, name: this.name, rows, emojis, materials: vanilla.materials, tooltips: this.resources.tooltips(), menu: hasMenu(this.resources), report: { converted: this.summary(rows, emojis), findings: this.findings } };
  }

  /** What an item looks like. */
  preview(key: number, shown: Shown = 'item'): Preview {
    try {
      if (shown === 'glyph') {
        const { texture } = this.configs.glyphs[key][1];
        return typeof texture === 'string' ? this.resources.preview({ parent: 'item/generated', textures: { layer0: fullName(texture, '.png') } }) : { kind: 'none' };
      }
      if (shown === 'placed') return this.placed(this.sources[key]);
      if (typeof shown === 'string' && shown.startsWith('tooltip:')) return this.resources.tooltip(shown.slice(8));
      const back = typeof shown === 'number' ? shown : 0;
      const model = modelOf(this.sources[key], this.resources);
      const preview = this.resources.preview(model);
      const boxes = back ? solid(preview) : undefined;
      return boxes && preview.kind !== 'none' ? { kind: 'model', boxes, textures: preview.textures, turn: [0, 0, 0], worn: this.back(this.sources[key], boxes, preview, back) } : preview;
    } catch {
      return { kind: 'none' };
    }
  }
  private placed(source: Source): Preview {
    const inPack = isData(source.item?.Mechanics) && isData(source.item.Mechanics.furniture) ? source.item.Mechanics.furniture : undefined;
    // Placed furniture can look like another item of the pack.
    const other = typeof inPack?.item === 'string' ? this.sources.find(({ row }) => row.id === inPack.item) : undefined;
    const model = modelOf(other ?? source, this.resources);
    const preview = this.resources.preview(model);
    const boxes = solid(preview);
    const stands = boxes && standing(inPack ?? this.furniture(source), (where) => this.resources.shown(model, where));
    if (!boxes || !stands || preview.kind === 'none') return preview;
    return { kind: 'model', boxes, textures: preview.textures, turn: preview.kind === 'model' ? preview.turn : [0, 0, 0], stands };
  }
  /** The options for an item that the visitor turned into furniture. */
  private furniture(source: Source, id = source.row.id) {
    return furniture(id, onFloor(solid(this.resources.preview(modelOf(source, this.resources))) ?? []));
  }
  private back(source: Source, boxes: Box[], preview: Preview, size: number): Display {
    return onBack(boxes, source.row.id, preview.kind === 'model' ? preview.turn : [0, 0, 0], size, this.resources.onHead(modelOf(source, this.resources)));
  }

  /** Writes the download. `rows` is the table as the visitor left it. */
  build(rows: Row[], packName: string, emojis: Emoji[] = this.emojis()): { parts: Uint8Array<ArrayBuffer>[]; fileName: string; report: Report; first: First } {
    if (idProblems(rows).size || rows.some((row) => row.keep && !validMaterial(row))) throw new Error('The table still has mistakes');
    const findings = new Findings();
    const kept = rows.filter(({ keep }) => keep);

    const folder = packName.normalize('NFKD').replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Pack';
    const slug = cleanId(folder);
    // When an ID was used twice, the first item with it is the one that others mean.
    const ids = new Map<string, string>();
    const gone = new Set<string>();
    for (const { key, id, keep } of rows) {
      const old = this.sources[key].row.id;
      if (keep) { if (!ids.has(old)) ids.set(old, id); } else gone.add(old);
    }
    // The first findings were written down with the IDs of that moment.
    const renamed = (place: string) => place.replace(/^((?:item )?)([^\s:]+)(?=$|: )/, (all, before, id) => before + (ids.get(id) ?? id));
    for (const { level, text, where } of this.findings) for (const place of where.length ? where : ['']) findings.add(level, text, renamed(place));
    const how = (where: string) => ({
      ids,
      used: (id: string) => {
        if (ids.has(id) || /^(minecraft:)?[a-z_]+$/i.test(id) && vanilla.materials.includes(id.replace(/^minecraft:/, '').toUpperCase())) return;
        findings.add('missing', gone.has(id) ? `The item ${id} was left out, but it is still used` : `The item ${id} is used, but it is not in the pack`, where);
      },
      doubt: (what: string, path: string) => findings.add('check', 'Check this one', `${where}: ${path} ${what}`),
    });

    for (const { id, keep } of rows) if (!keep) findings.add('skipped', 'Items you left out', id);

    const files: ZipFile[] = [];
    const text = (path: string, content: string) => files.push({ path, read: () => new TextEncoder().encode(content) as Uint8Array<ArrayBuffer> });
    // The model that is worn builds on the one from the pack, which stays as it was for other items.
    const worn = (row: Row) => {
      const source = this.sources[row.key];
      const model = modelOf(source, this.resources);
      const preview = this.resources.preview(model);
      text(`pack/external_packs/${folder}/assets/${slug}/models/worn/${row.id}.json`, JSON.stringify({ ...model, display: { head: this.back(source, solid(preview) ?? [], preview, row.size ?? 1) } }, null, 2));
      return `${slug}:worn/${row.id}`;
    };
    if (kept.length) text(`items/${slug}.yml`, writeYaml(kept.map((row) => [row.id, withTooltip(row, this.sources[row.key].row, wearable(row, this.item(row, convert(this.sources[row.key].item, how(row.id)) as Data | undefined), worn))])));
    const inMenu = menuImages(this.resources, this.configs.glyphs);
    for (const { id, keep } of emojis) {
      if (keep) continue;
      findings.add('skipped', 'Emojis and images you left out', id);
      if (inMenu.has(id)) findings.add('missing', `The image ${id} was left out, but it is still used`, 'escape menu');
    }
    const glyphs = unique(emojis.filter(({ keep }) => keep).map((emoji): [string, Data] => [emoji.id, withTyped(emoji, emojiOf(this.configs.glyphs[emoji.key], emoji.key), this.configs.glyphs[emoji.key][1])]), 'glyph', findings);
    if (glyphs.length) text(`glyphs/${slug}.yml`, writeYaml(glyphs));
    for (const [type, recipes] of this.configs.recipes) {
      text(`recipes/${type}/${slug}.yml`, writeYaml(unique(recipes, `${type} recipe`, findings).map(([id, recipe]) => [id, convert(recipe, how(`${type} recipe ${id}`))])));
    }
    for (const [path, entry] of this.resources.files) files.push({ path: `pack/external_packs/${folder}/${path}`, read: entry.read });

    const report: Report = { converted: this.summary(rows, emojis), findings: [...findings.list(), ...wornFindings(rows)] };
    const emoji = emojis.find(({ keep, chat, typed }) => keep && chat && split(typed).length);
    const first: First = {
      menu: hasMenu(this.resources),
      item: (kept.find(({ kind }) => kind !== 'template') ?? kept[0])?.id, tooltip: this.resources.tooltips()[0],
      // NacroPacks gives an emoji without a permission this one.
      emoji: emoji && { typed: split(emoji.typed)[0], permission: emoji.permission ?? `nacropacks.glyphs.${emoji.id}` },
    };
    text('README.txt', readme(folder, first, report));
    return { parts: writeZip(files), fileName: `${folder}-for-NacroPacks.zip`, report, first };
  }

  /** The config of one item. What the visitor did not touch stays as it was in the pack. */
  private item(row: Row, converted?: Data): Data {
    const { row: before, model, texture } = this.sources[row.key];
    if (row.bare) return { itemname: row.name, material: row.material };
    if (!converted) {
      const item: Data = {
        itemname: row.name, material: row.material,
        Pack: texture ? { parent_model: row.kind === 'tool' ? 'item/handheld' : 'item/generated', texture } : { model },
      };
      if (row.kind === 'furniture') item.Mechanics = { furniture: this.furniture(this.sources[row.key], row.id) };
      return item;
    }
    const item: Data = {};
    // The name and base item come first, also when the pack did not have them.
    if (row.name !== before.name) converted[nameKey(converted)] = row.name;
    if (row.material && row.material !== String(converted.material ?? '')) {
      if (converted.itemname !== undefined) item.itemname = converted.itemname;
      item.material = row.material;
      delete converted.material;
    }
    Object.assign(item, converted);
    if (row.kind !== before.kind) {
      const mechanics = isData(item.Mechanics) ? { ...item.Mechanics } : {};
      delete mechanics.furniture;
      if (row.kind === 'furniture') mechanics.furniture = this.furniture(this.sources[row.key], row.id);
      if (Object.keys(mechanics).length) item.Mechanics = mechanics;
      else delete item.Mechanics;
      const parent = isData(item.Pack) && typeof item.Pack.parent_model === 'string' ? fullName(item.Pack.parent_model) : '';
      if (/^minecraft:item\/(generated|handheld)$/.test(parent)) item.Pack = { ...item.Pack as Data, parent_model: row.kind === 'tool' ? 'item/handheld' : 'item/generated' };
    }
    return item;
  }
}

/** Gives a second entry with the same ID a number, so neither is lost. */
function unique(entries: [string, Data][], what: string, findings: Findings): [string, Data][] {
  const used = new Set(entries.map(([id]) => id));
  const seen = new Set<string>();
  return entries.map(([id, entry]) => {
    if (!seen.has(id)) { seen.add(id); return [id, entry]; }
    let n = 2;
    while (used.has(`${id}_${n}`)) n += 1;
    used.add(`${id}_${n}`);
    findings.add('warning', `Two of these had the same ID, so one was renamed`, `${what} ${id} is now ${id}_${n}`);
    return [`${id}_${n}`, entry];
  });
}

/** Adds what makes an item wearable. `worn` writes its model for on the back, and gives the name of that. */
function wearable(row: Row, item: Data, worn: (row: Row) => string): Data {
  const components = isData(item.Components) ? item.Components : {};
  if (row.kind === 'elytra') {
    const glides = row.material === 'ELYTRA' ? {} : { Components: { ...components, glider: true } };
    return { ...item, ...glides, CustomArmor: { id: row.id, elytra: row.elytra } };
  }
  if (row.kind !== 'back') return item;
  const pack = Object.entries(isData(item.Pack) ? item.Pack : {}).filter(([option]) => !/^(model|parent|parent_model|textures?)$/.test(option));
  return { ...item, Pack: { model: worn(row), ...Object.fromEntries(pack) }, Components: { ...components, equippable: { slot: 'HEAD' } } };
}

/** Writes the tooltip that the visitor chose. */
function withTooltip(row: Row, before: Row, item: Data): Data {
  if (row.tooltip === before.tooltip && !row.bare) return item;
  const components = isData(item.Components) ? { ...item.Components } : {};
  delete components.tooltip_style;
  if (row.tooltip) components.tooltip_style = row.tooltip;
  const changed: Data = { ...item, Components: components };
  if (!Object.keys(components).length) delete changed.Components;
  return changed;
}

const split = (typed: string) => typed.split(',').map((text) => text.trim()).filter(Boolean);
/** Writes what the visitor changed about an emoji. */
function withTyped(emoji: Emoji, before: Emoji, glyph: Data): Data {
  const changed = { ...glyph };
  if (emoji.typed !== before.typed) {
    delete changed.placeholder;
    delete changed.placeholders;
    if (split(emoji.typed).length) changed.placeholders = split(emoji.typed);
  }
  if (emoji.permission !== before.permission) changed.permission = emoji.permission;
  return changed;
}

/** The shape of an item as boxes. A flat one becomes a thin plate. */
function solid(preview: Preview): Box[] | undefined {
  if (preview.kind === 'model') return preview.boxes;
  if (preview.kind === 'none') return undefined;
  return preview.textures.map((_, texture) => {
    const face = { uv: [0, 0, 16, 16] as [number, number, number, number], turn: 0, texture };
    return { from: [0, 0, 7.5 - texture / 50], to: [16, 16, 8.5 + texture / 50], faces: { north: { ...face, uv: [16, 0, 0, 16] }, south: face } };
  });
}

/** Finds the elytra texture that goes with an item: one with the same name, or the only one when the item is a pair of wings. */
function elytraFor(id: string, elytras: string[]) {
  const same = elytras.find((name) => cleanId(name.split('/').pop()!) === id);
  return same ?? (elytras.length === 1 && words(id).some((word) => /^(wings?|elytras?)$/.test(word)) ? elytras[0] : undefined);
}

function modelRows(resources: Resources, findings: Findings): Source[] {
  const models = resources.models();
  const missing = new Map(models.map(({ name, path, model }) => [name, resources.check(model, path)]));
  const parents = new Set(models.flatMap(({ model }) => typeof model.parent === 'string' ? fullName(model.parent) : []));
  const sources: Source[] = [];
  const elytras = resources.elytras();
  const add = (path: string, kind: Partial<Source>) => {
    const id = cleanId(path.split(/[/:]/).pop()!);
    const material = guessMaterial(id);
    const start: Row = { key: sources.length, id, name: titled(id), material, kind: isTool(material) ? 'tool' : 'item', keep: true, notes: [], elytra: elytraFor(id, elytras) };
    const row = start.kind === 'tool' ? start : withKind(start, start.elytra ? 'elytra' : wornOnBack(id) ? 'back' : 'item');
    sources.push({ row, ...kind });
    return row;
  };
  for (const { name, path, model } of models) {
    if (Array.isArray(model.overrides) && name.startsWith('minecraft:') && vanilla.models.has(name.slice(10))) {
      findings.add('skipped', 'Changes to Minecraft’s own items. NacroPacks makes these itself', path);
      resources.files.delete(path);
    } else if (parents.has(name)) findings.add('skipped', 'Models that other models are built on. They are in the download, but are not items', path);
    else {
      const row = add(name, { model: name });
      if (missing.get(name)) row.notes.push('Some of its files are missing');
      row.hiddenOnHead = resources.hiddenOnHead(model);
    }
  }
  const textures = [...resources.files.keys()].flatMap((path) => {
    const [, space, name] = path.match(/^assets\/([^/]+)\/textures\/(.+)\.png$/i) ?? [];
    return space ? [{ path, name: `${space}:${name}` }] : [];
  });
  if (!models.length) {
    // Only pictures: each one becomes a flat item, apart from the ones that are for something else.
    const inFonts = resources.inFonts();
    for (const { name } of textures) if (!inFonts.has(name) && !/:(.*\/)?(gui|font|entity|environment|misc|painting|particle|colormap|map|mob_effect|models|trims|effect)\//.test(name)) add(name, { texture: name });
  } else {
    const used = new Set(models.flatMap(({ model }) => [...resources.resolve(model).textures.values()].map((name) => fullName(name))));
    for (const { row } of sources) if (row.elytra) used.add(row.elytra);
    for (const { path, name } of textures) if (!used.has(name) && !/:gui\/sprites\/tooltip\//.test(name)) findings.add('skipped', 'Textures that no model uses. They are in the download, but are not items', path);
  }
  if (!sources.length) {
    // A pack with only tooltips has no items, so each tooltip gets one to try it on.
    for (const tooltip of resources.tooltips()) {
      const row = add(tooltip, {});
      Object.assign(row, { kind: 'tool', material: 'NETHERITE_SWORD', tooltip, bare: true, elytra: undefined, notes: ['An item to try the tooltip on. You can give it any base item'] });
    }
  }
  return sources;
}

const strings = (value: unknown): string[] =>
  typeof value === 'string' ? [value] : Array.isArray(value) ? value.flatMap(strings) : isData(value) ? Object.values(value).flatMap(strings) : [];

function nexoRows(configs: Configs, resources: Resources, findings: Findings): Source[] {
  for (const { path, model } of resources.models()) resources.check(model, path);
  const need = (what: 'model' | 'texture', value: unknown, where: string) => {
    let missing = 0;
    for (const text of strings(value)) {
      const name = fullName(text, what === 'model' ? '.json' : '.png');
      const there = what === 'model' ? resources.hasModel(name) : resources.hasTexture(name) || resources.files.has(`assets/${text.replace(':', '/textures/')}`);
      if (there) continue;
      findings.add('missing', `The ${what} ${name} is not in the pack`, where);
      missing += 1;
    }
    return missing;
  };
  for (const [id, glyph] of configs.glyphs) if (typeof glyph.texture === 'string') need('texture', glyph.texture, `glyph ${id}`);

  const elytras = resources.elytras();
  return configs.items.map(([id, item], key) => {
    const pack = isData(item.Pack) ? item.Pack : {};
    const name = item[nameKey(item)];
    const kind = kindOf(item);
    const fromTemplate = item.template !== undefined || item.templates !== undefined;
    const row: Row = {
      key, id, name: typeof name === 'string' ? name : titled(id), kind, keep: true, notes: [],
      material: typeof item.material === 'string' ? item.material.toUpperCase().replace(/^MINECRAFT:/, '') : fromTemplate ? '' : 'PAPER',
    };
    let missing = 0;
    if (kind !== 'template') {
      for (const [option, value] of Object.entries(pack)) {
        if (/^(model|parent|parent_model|\w+_models?)$/.test(option)) missing += need('model', value, `item ${id}`);
        if (/^(textures?|\w+_textures?)$/.test(option)) missing += need('texture', value, `item ${id}`);
      }
      for (const [option, value] of Object.entries(isData(item.CustomArmor) ? item.CustomArmor : {})) if (option !== 'id') missing += need('texture', value, `item ${id}`);
    }
    if (missing) row.notes.push('Some of its files are missing');
    const unknown = unknownOptions(item);
    for (const option of unknown) findings.add('check', 'Check this one', `${id}: ${option} is not an option we know`);
    if (unknown.length) row.notes.push(`Check ${unknown.join(', ')}`);
    const model = typeof pack.model === 'string' ? resources.model(pack.model) : undefined;
    if (model) row.hiddenOnHead = resources.hiddenOnHead(model);
    const style = isData(item.Components) ? item.Components.tooltip_style : undefined;
    if (typeof style === 'string') row.tooltip = fullName(style);
    if (!isData(item.CustomArmor)) row.elytra = elytraFor(id, elytras);
    return { row, item };
  });
}

/** The model of an item: one that builds on its model file, or one made from its textures. */
function modelOf({ item, model, texture }: Source, resources: Resources): Data {
  if (texture) return { parent: 'item/generated', textures: { layer0: texture } };
  if (model) return { parent: model };
  const pack = isData(item?.Pack) ? item.Pack : {};
  if (typeof pack.model === 'string' && resources.model(pack.model)) return { parent: fullName(pack.model, '.json') };
  const given = pack.textures ?? pack.texture;
  const textures: Data = {};
  if (isData(given)) for (const [name, value] of Object.entries(given)) textures[name] = typeof value === 'string' ? value.replace(/\.png$/i, '') : value;
  else strings(given).forEach((value, i) => { textures[`layer${i}`] = value.replace(/\.png$/i, ''); });
  const parent = typeof pack.parent_model === 'string' ? pack.parent_model : 'item/generated';
  if (/cube_all$/.test(parent) && textures.layer0) textures.all = textures.layer0;
  if (/cross$/.test(parent) && textures.layer0) textures.cross = textures.layer0;
  return { parent, textures };
}
