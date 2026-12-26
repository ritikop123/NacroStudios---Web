// One opened pack: finds out what it is, lists its items, and writes the zip for NacroPacks.
import { archiveKind, type Entry, newBudget, openArchive, type Unrar } from './archive';
import { cleanId, guessMaterial, idProblems, isArmor, isTool, titled, validMaterial, wornOnBack } from './ids';
import { type ConfigFile, type Configs, convert, formatOf, sortConfigs, unknownOptions } from './nexo';
import { readme } from './readme';
import { fullName, Resources } from './resources';
import { type Analysis, type Finding, Findings, type Kind, PackError, type PackType, type Preview, type Report, type Row } from './types';
import { vanilla } from './vanilla';
import { type Data, isData, readYaml, writeYaml } from './yaml';
import { writeZip, type ZipFile } from './zip';

const isYaml = (path: string) => /\.ya?ml$/i.test(path);
const isArchive = (path: string) => /\.(zip|rar|7z)$/i.test(path);
/** Splits a path at its `assets` folder. */
const assetPath = (path: string) => {
  const [, before, after] = path.match(/^(.*?)(?<![^/])(assets\/[^/]+\/.+)$/i) ?? [];
  return after ? { before: before.replace(/\/$/, ''), after: after.replace(/^assets/i, 'assets') } : undefined;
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
/** Which option holds the name that players see. */
const nameKey = (item: Data) => typeof item.itemname !== 'string' && typeof item.customname === 'string' ? 'customname' : 'itemname';
const furniture = (id: string) => ({ hitbox: { barriers: ['0,0,0'] }, drop: { silktouch: false, loots: [{ nacro_item: id }] } });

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
      if (has('nexo')) return { type: 'nexo' as const, files: files.filter((file) => { const format = formats.get(file); return !format || format === 'nexo'; }), others: files.filter((file) => { const format = formats.get(file); return format && format !== 'nexo'; }) };
      if (has('oraxen')) throw new PackError('oraxen');
      if (has('itemsadder')) throw new PackError('itemsadder');
      return entries.some(({ path }) => assetPath(path)) ? { type: 'models' as const, files: [], others: [] } : undefined;
    };
    let found = recognise();
    for (let depth = 0; !found && depth < 2 && await unpack(() => true); depth++) found = recognise();
    if (!found) throw new PackError('unsupported', broken[0]);
    if (found.type === 'nexo') await unpack((path) => /(^|\/)external_packs\//i.test(path));
    for (const problem of broken) findings.add('error', 'This YAML file has a mistake in it and was left out', problem);
    for (const { path } of found.others) findings.add('skipped', 'Configs for another plugin. The Nexo ones were used', path);

    // The assets closest to the configs come first, then the ones that are least deep.
    const places = new Map<string, { entry: Entry; path: string }[]>();
    for (const entry of entries) {
      const asset = assetPath(entry.path);
      if (!asset) {
        if (!isYaml(entry.path)) findings.add('skipped', 'Not needed on the server, so left out', entry.path);
        continue;
      }
      const list = places.get(asset.before);
      if (list) list.push({ entry, path: asset.after });
      else places.set(asset.before, [{ entry, path: asset.after }]);
    }
    const home = found.files.find((file) => formatOf(file) === 'nexo')?.path ?? '';
    const order = [...places.keys()].sort((a, b) => shared(b, home) - shared(a, home) || a.split('/').length - b.split('/').length || a.localeCompare(b));
    const resources = new Resources(findings);
    for (const place of order) resources.add(places.get(place)!);

    const base = fileName.replace(/\.\w+$/, '').replace(/[ _-]*\(\d+\)$/, '');
    const name = (order[0] ?? home).split('/').slice(0, order.length ? undefined : -1).reverse().find((part) => part && !/^(nexo|nacropacks|pack|packs|resource ?_?packs?|contents?|items|recipes|glyphs|external_packs|download.*|overlay.*|\d[\d._]*)$/i.test(part)) ?? base;
    const configs = found.type === 'nexo' ? sortConfigs(found.files, findings) : { items: [], glyphs: [], recipes: new Map() };
    const sources = found.type === 'nexo' ? nexoRows(configs, resources, findings) : modelRows(resources, findings);
    return new Project(found.type, name, resources, configs, sources, findings.list());
  }

  private summary(rows: Row[]) {
    const count = (extension: RegExp) => [...this.resources.files.keys()].filter((path) => extension.test(path)).length;
    return {
      items: rows.filter(({ keep }) => keep).length, glyphs: this.configs.glyphs.length,
      recipes: [...this.configs.recipes.values()].reduce((sum, list) => sum + list.length, 0),
      models: count(/\/models\/.+\.json$/i), textures: count(/\/textures\/.+\.(png|gif)$/i),
    };
  }

  analysis(): Analysis {
    const rows = this.sources.map(({ row }) => row);
    return { type: this.type, name: this.name, rows, materials: vanilla.materials, report: { converted: this.summary(rows), findings: this.findings } };
  }

  preview(key: number): Preview {
    const source = this.sources[key];
    try {
      if (source?.item) return nexoPreview(source.item, this.resources);
      if (source?.texture) return this.resources.preview({ parent: 'item/generated', textures: { layer0: source.texture } });
      const model = source?.model && this.resources.model(source.model);
      return model ? this.resources.preview(model) : { kind: 'none' };
    } catch {
      return { kind: 'none' };
    }
  }

  /** Writes the download. `rows` is the table as the visitor left it. */
  build(rows: Row[], packName: string): { parts: Uint8Array<ArrayBuffer>[]; fileName: string; report: Report; first: string } {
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
    text(`items/${slug}.yml`, writeYaml(kept.map((row) => [row.id, this.item(row, convert(this.sources[row.key].item, how(row.id)) as Data | undefined)])));
    if (this.configs.glyphs.length) text(`glyphs/${slug}.yml`, writeYaml(unique(this.configs.glyphs, 'glyph', findings)));
    for (const [type, recipes] of this.configs.recipes) {
      text(`recipes/${type}/${slug}.yml`, writeYaml(unique(recipes, `${type} recipe`, findings).map(([id, recipe]) => [id, convert(recipe, how(`${type} recipe ${id}`))])));
    }
    for (const [path, entry] of this.resources.files) files.push({ path: `pack/external_packs/${folder}/${path}`, read: entry.read });

    const report: Report = { converted: this.summary(rows), findings: findings.list() };
    const first = (kept.find(({ kind }) => kind !== 'template') ?? kept[0])?.id ?? '';
    text('README.txt', readme(folder, first, report));
    return { parts: writeZip(files), fileName: `${folder}-for-NacroPacks.zip`, report, first };
  }

  /** The config of one item. What the visitor did not touch stays as it was in the pack. */
  private item(row: Row, converted?: Data): Data {
    const { row: before, model, texture } = this.sources[row.key];
    if (!converted) {
      const item: Data = {
        itemname: row.name, material: row.material,
        Pack: texture ? { parent_model: row.kind === 'tool' ? 'item/handheld' : 'item/generated', texture } : { model },
      };
      if (row.kind === 'furniture') item.Mechanics = { furniture: furniture(row.id) };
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
      if (row.kind === 'furniture') mechanics.furniture = furniture(row.id);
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

const headNote = 'Invisible when worn on the head';
const backNote = 'Works in the hand. On a player’s back it needs a cosmetics plugin';
/** The warnings about how an item looks on a player. */
function worn(row: Row, model: Data | undefined, resources: Resources, findings: Findings) {
  if (model && resources.hiddenOnHead(model)) {
    row.notes.push(headNote);
    findings.add('warning', `${headNote}, because the head size in the model is 0`, row.id);
  }
  if (row.kind !== 'armor' && row.kind !== 'furniture' && row.kind !== 'block' && wornOnBack(row.id)) {
    row.notes.push(backNote);
    findings.add('warning', 'Wings, backpacks and capes work in the hand. To show them on a player’s back you also need a cosmetics plugin', row.id);
  }
}

function modelRows(resources: Resources, findings: Findings): Source[] {
  const models = resources.models();
  const missing = new Map(models.map(({ name, path, model }) => [name, resources.check(model, path)]));
  const parents = new Set(models.flatMap(({ model }) => typeof model.parent === 'string' ? fullName(model.parent) : []));
  const sources: Source[] = [];
  const add = (path: string, kind: Partial<Source>) => {
    const id = cleanId(path.split(/[/:]/).pop()!);
    const material = guessMaterial(id);
    const row: Row = { key: sources.length, id, name: titled(id), material, kind: isTool(material) ? 'tool' : 'item', keep: true, notes: [] };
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
      worn(row, model, resources, findings);
    }
  }
  const textures = [...resources.files.keys()].flatMap((path) => {
    const [, space, name] = path.match(/^assets\/([^/]+)\/textures\/(.+)\.png$/i) ?? [];
    return space ? [{ path, name: `${space}:${name}` }] : [];
  });
  if (!models.length) {
    // Only pictures: each one becomes a flat item, apart from the ones that are for something else.
    for (const { name } of textures) if (!/:(.*\/)?(gui|font|entity|environment|misc|painting|particle|colormap|map|mob_effect|models|trims|effect)\//.test(name)) worn(add(name, { texture: name }), undefined, resources, findings);
  } else {
    const used = new Set(models.flatMap(({ model }) => [...resources.resolve(model).textures.values()].map((name) => fullName(name))));
    for (const { path, name } of textures) if (!used.has(name)) findings.add('skipped', 'Textures that no model uses. They are in the download, but are not items', path);
  }
  if (!sources.length) throw new PackError('unsupported');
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
    }
    if (missing) row.notes.push('Some of its files are missing');
    const unknown = unknownOptions(item);
    for (const option of unknown) findings.add('check', 'Check this one', `${id}: ${option} is not an option we know`);
    if (unknown.length) row.notes.push(`Check ${unknown.join(', ')}`);
    worn(row, typeof pack.model === 'string' ? resources.model(pack.model) : undefined, resources, findings);
    return { row, item };
  });
}

function nexoPreview(item: Data, resources: Resources): Preview {
  const pack = isData(item.Pack) ? item.Pack : {};
  const model = typeof pack.model === 'string' ? resources.model(pack.model) : undefined;
  if (model) return resources.preview(model);
  const given = pack.textures ?? pack.texture;
  const textures: Data = {};
  if (isData(given)) for (const [name, value] of Object.entries(given)) textures[name] = typeof value === 'string' ? value.replace(/\.png$/i, '') : value;
  else strings(given).forEach((value, i) => { textures[`layer${i}`] = value.replace(/\.png$/i, ''); });
  const parent = typeof pack.parent_model === 'string' ? pack.parent_model : 'item/generated';
  if (/cube_all$/.test(parent) && textures.layer0) textures.all = textures.layer0;
  if (/cross$/.test(parent) && textures.layer0) textures.cross = textures.layer0;
  return resources.preview({ parent, textures });
}
