// The models and textures of a pack: which files there are, what each model needs, and what it looks like.
import type { Entry } from './archive';
import { type Box, type Display, type Face, Findings, type Picture, type Preview, type Side, type Slices, type Vec } from './types';
import { vanilla } from './vanilla';
import { type Data, isData } from './yaml';

/** What a resource pack can hold. Anything else inside `assets` is left out. */
const allowed = /\.(png|json|mcmeta|gif|ogg|ttf|otf|fsh|vsh|glsl|bin|hex|properties)$/i;
const builtin = new Set(['minecraft:builtin/generated', 'minecraft:builtin/entity', 'minecraft:builtin/missing']);
const cube = { up: '#up', down: '#down', north: '#north', south: '#south', east: '#east', west: '#west' };
const full = (faces: Record<string, string>, from = [0, 0, 0], to = [16, 16, 16], rotation?: Data) =>
  ({ from, to, rotation, faces: Object.fromEntries(Object.entries(faces).map(([side, texture]) => [side, { texture }])) });
/** The few models of Minecraft itself that packs build on, for the previews. */
const known: Record<string, Data> = {
  'block/cube': { elements: [full(cube)], display: { gui: { rotation: [30, 225, 0] } } },
  'block/cube_all': { parent: 'block/cube', textures: { up: '#all', down: '#all', north: '#all', south: '#all', east: '#all', west: '#all' } },
  'block/cube_column': { parent: 'block/cube', textures: { up: '#end', down: '#end', north: '#side', south: '#side', east: '#side', west: '#side' } },
  'block/cube_bottom_top': { parent: 'block/cube', textures: { up: '#top', down: '#bottom', north: '#side', south: '#side', east: '#side', west: '#side' } },
  'block/cube_top': { parent: 'block/cube', textures: { up: '#top', down: '#side', north: '#side', south: '#side', east: '#side', west: '#side' } },
  'block/orientable': { parent: 'block/cube', textures: { up: '#top', down: '#top', north: '#front', south: '#side', east: '#side', west: '#side' } },
  'block/cross': {
    elements: [
      full({ north: '#cross', south: '#cross' }, [0.8, 0, 8], [15.2, 16, 8], { origin: [8, 8, 8], axis: 'y', angle: 45, rescale: true }),
      full({ west: '#cross', east: '#cross' }, [8, 0, 0.8], [8, 16, 15.2], { origin: [8, 8, 8], axis: 'y', angle: 45, rescale: true }),
    ],
  },
  'block/block': { display: { gui: { rotation: [30, 225, 0] } } },
};

/** `item/ruby` is short for `minecraft:item/ruby`. */
export function fullName(name: string, extension = '') {
  const plain = name.trim().replace(new RegExp(`${extension.replace('.', '\\.')}$`, 'i'), '');
  return plain.includes(':') ? plain : `minecraft:${plain}`;
}
const own = (name: string) => name.startsWith('minecraft:') ? name.slice(10) : undefined;
export const file = (name: string, folder: string, extension: string) => `assets/${name.replace(':', `/${folder}/`)}${extension}`;

/** The two textures of a tooltip. */
export const tooltipParts = (style: string) => ['background', 'frame'].map((part) => `${style.replace(':', ':gui/sprites/tooltip/')}_${part}`);

export type Resolved = { chain: Data[]; textures: Map<string, string>; root: string; missingParent?: string };

export class Resources {
  /** By their path from `assets` on. */
  readonly files = new Map<string, Entry>();
  private parsed = new Map<string, Data | undefined>();

  constructor(private findings: Findings) {}

  add(entries: { entry: Entry; path: string }[]) {
    for (const { entry, path } of entries) {
      if (!allowed.test(path)) this.findings.add('skipped', 'Not needed in a resource pack, so left out', entry.path);
      else if (this.files.has(path)) this.findings.add('skipped', 'Found twice in the pack. The first one was used', entry.path);
      else {
        if (!/^[a-z0-9_./-]+$/.test(path)) this.findings.add('warning', 'Minecraft only loads files whose names use a-z, 0-9, _, - and . (rename these)', path);
        this.files.set(path, entry);
      }
    }
  }

  /** Adds a model that the config describes, unless the pack has it as a file. */
  make(name: string, model: Data) {
    const path = file(fullName(name, '.json'), 'models', '.json');
    if (!this.files.has(path)) this.write(path, model);
  }
  write(path: string, content: Data) {
    const bytes = new TextEncoder().encode(JSON.stringify(content, null, 2)) as Uint8Array<ArrayBuffer>;
    this.files.set(path, { path, size: bytes.length, read: () => bytes });
    this.parsed.delete(path);
  }

  hasTexture(name: string) {
    const vanillaName = own(name);
    return this.files.has(file(name, 'textures', '.png')) || (vanillaName !== undefined && vanilla.textures.has(vanillaName));
  }
  hasModel(name: string) {
    const vanillaName = own(name);
    return this.files.has(file(name, 'models', '.json')) || builtin.has(name) || (vanillaName !== undefined && vanilla.models.has(vanillaName));
  }

  /** Every readable model in the pack. The ones that cannot be read are reported and taken out. */
  models() {
    const found: { name: string; path: string; model: Data }[] = [];
    for (const path of [...this.files.keys()]) {
      const [, space, name] = path.match(/^assets\/([^/]+)\/models\/(.+)\.json$/i) ?? [];
      if (!space) {
        if (/\.(json|mcmeta)$/i.test(path)) this.json(path);
        continue;
      }
      const model = this.json(path);
      // Armor layers were once kept between the models.
      if (model && !(Array.isArray(model.layers) || isData(model.layers))) found.push({ name: `${space}:${name}`, path, model });
    }
    return found;
  }

  json(path: string): Data | undefined {
    if (this.parsed.has(path)) return this.parsed.get(path);
    const entry = this.files.get(path);
    let data: Data | undefined;
    if (entry) {
      try {
        const value: unknown = JSON.parse(new TextDecoder().decode(entry.read()).replace(/^\uFEFF/, ''));
        if (!isData(value)) throw new Error('it is not a JSON object');
        data = value;
      } catch (error) {
        this.findings.add('error', 'This JSON file has a mistake in it and was left out', `${path}: ${(error as Error).message.split('\n')[0]}`);
        this.files.delete(path);
      }
    }
    this.parsed.set(path, data);
    return data;
  }

  /** Follows a model up through its parents. */
  resolve(start: Data): Resolved {
    const chain: Data[] = [];
    const textures = new Map<string, string>();
    const seen = new Set<string>();
    let model: Data | undefined = start;
    let root = '';
    let missingParent: string | undefined;
    while (model) {
      chain.push(model);
      if (isData(model.textures)) {
        for (const [key, value] of Object.entries(model.textures)) {
          const name = isData(value) ? value.sprite : value;
          if (typeof name === 'string' && !textures.has(key)) textures.set(key, name);
        }
      }
      if (typeof model.parent !== 'string') break;
      const parent = fullName(model.parent);
      if (seen.has(parent)) break;
      seen.add(parent);
      root = parent;
      const path = file(parent, 'models', '.json');
      if (!this.files.has(path) && !this.hasModel(parent)) missingParent = parent;
      model = this.files.has(path) ? this.json(path) : known[own(parent) ?? ''];
    }
    return { chain, textures, root, missingParent };
  }

  /** Follows `#name` to the texture it stands for. */
  private texture(textures: Map<string, string>, value: string) {
    let name: string | undefined = value;
    for (let i = 0; name?.startsWith('#') && i < 32; i++) name = textures.get(name.slice(1));
    return name && !name.startsWith('#') ? fullName(name) : undefined;
  }

  /** Reports what a model needs and the pack does not have. */
  check(model: Data, where: string) {
    const { textures, missingParent } = this.resolve(model);
    let missing = 0;
    if (missingParent) {
      this.findings.add('missing', `The model ${missingParent} is not in the pack`, where);
      missing += 1;
    }
    for (const value of new Set(textures.values())) {
      if (value.startsWith('#')) continue;
      const name = fullName(value);
      if (this.hasTexture(name)) continue;
      this.findings.add('missing', `The texture ${name} is not in the pack`, where);
      missing += 1;
    }
    return missing;
  }

  model(name: string) { return this.json(file(fullName(name, '.json'), 'models', '.json')); }

  /** How the model sits on a player's head, when it says so. */
  onHead(model: Data) { return this.shown(model, 'head'); }
  /** How the model is moved in one of the places that `display` names, such as `fixed`. */
  shown(model: Data, where: string): Display | undefined {
    const head = this.resolve(model).chain.map(({ display }) => isData(display) ? display[where] : undefined).find(isData);
    return head && { rotation: vec(head.rotation) ?? [0, 0, 0], translation: vec(head.translation) ?? [0, 0, 0], scale: vec(head.scale) ?? [1, 1, 1] };
  }
  /** True when the model is shrunk to nothing on a player's head. */
  hiddenOnHead(model: Data) { return this.onHead(model)?.scale.every((size) => size === 0) ?? false; }

  /** The textures for elytras, by name. */
  elytras() {
    return [...this.files.keys()].flatMap((path) => {
      const [, space, name] = path.match(/^assets\/([^/]+)\/textures\/(entity\/equipment\/wings\/.+)\.png$/) ?? [];
      return space ? [`${space}:${name}`] : [];
    });
  }

  /** The textures that a font uses, such as the picture of a menu. */
  inFonts() {
    return new Set([...this.files.keys()].filter((path) => /^assets\/[^/]+\/font\/.+\.json$/.test(path)).flatMap((path) => {
      const providers = this.json(path)?.providers;
      return (Array.isArray(providers) ? providers : []).flatMap((provider) => isData(provider) && typeof provider.file === 'string' ? fullName(provider.file, '.png') : []);
    }));
  }

  /** The tooltips that an item can have, by their name for `tooltip_style`. */
  tooltips() {
    return [...new Set([...this.files.keys()].flatMap((path) => {
      const [, space, name] = path.match(/^assets\/([^/]+)\/textures\/gui\/sprites\/tooltip\/(.+)_(?:background|frame)\.png$/) ?? [];
      return space ? [`${space}:${name}`] : [];
    }))].sort();
  }
  tooltip(style: string): Preview {
    const layers = tooltipParts(style).flatMap((name) => {
      const picture = this.picture(name);
      return picture ? [{ picture, slices: this.slices(name) }] : [];
    });
    return layers.length ? { kind: 'tooltip', textures: layers.map(({ picture }) => picture), slices: layers.map(({ slices }) => slices) } : { kind: 'none' };
  }
  private slices(name: string): Slices | undefined {
    const meta = this.json(`${file(name, 'textures', '.png')}.mcmeta`);
    const scaling = isData(meta?.gui) ? meta.gui.scaling : undefined;
    if (!isData(scaling) || scaling.type !== 'nine_slice') return undefined;
    const { border } = scaling;
    const [width, height] = [number(scaling.width), number(scaling.height)];
    const sides = (isData(border) ? [border.left, border.top, border.right, border.bottom] : [border, border, border, border]).map((side) => Math.max(0, number(side))) as Slices['border'];
    return width > sides[0] + sides[2] && height > sides[1] + sides[3] ? { width, height, border: sides } : undefined;
  }

  preview(model: Data): Preview {
    const { chain, textures, root } = this.resolve(model);
    const pictures: Picture[] = [];
    const places = new Map<string, number>();
    const place = (value: unknown) => {
      if (typeof value !== 'string') return -1;
      // Some old models leave the # out.
      const name = this.texture(textures, value.startsWith('#') || !textures.has(value) ? value : `#${value}`);
      if (!name) return -1;
      if (!places.has(name)) {
        const picture = this.picture(name);
        places.set(name, picture ? pictures.push(picture) - 1 : -1);
      }
      return places.get(name)!;
    };

    const shaped = chain.find((step) => Array.isArray(step.elements));
    if (shaped) {
      const boxes = (shaped.elements as unknown[]).slice(0, 4000).flatMap((element) => box(element, place) ?? []);
      const gui = chain.map(({ display }) => isData(display) ? display.gui : undefined).find(isData);
      return boxes.length && pictures.length ? { kind: 'model', boxes, textures: pictures, turn: vec(gui?.rotation) ?? [0, 0, 0] } : { kind: 'none' };
    }
    if (/^minecraft:(item\/|builtin\/generated)/.test(root) || !root) {
      for (let layer = 0; textures.has(`layer${layer}`) && layer < 8; layer++) place(`#layer${layer}`);
      if (pictures.length) return { kind: 'flat', textures: pictures };
    }
    return { kind: 'none' };
  }

  /** In pixels. */
  textureHeight(name: string) {
    const png = this.files.get(file(name, 'textures', '.png'))?.read();
    return png && png.length > 24 ? new DataView(png.buffer, png.byteOffset).getUint32(20) : undefined;
  }

  private picture(name: string): Picture | undefined {
    const path = file(name, 'textures', '.png');
    try {
      const png = this.files.get(path)?.read();
      if (!png || png.length < 24) return undefined;
      const view = new DataView(png.buffer, png.byteOffset);
      const [width, height] = [view.getUint32(16), view.getUint32(20)];
      // A small file can unfold into a picture that fills the memory.
      if (view.getUint32(0) !== 0x89504e47 || !width || !height || width > 4096 || height > 32768 || width * height > 1 << 25) return undefined;
      return { png: png.slice(), animated: height > width && this.files.has(`${path}.mcmeta`) };
    } catch {
      return undefined;
    }
  }
}

const vec = (value: unknown): Vec | undefined =>
  Array.isArray(value) && value.length === 3 && value.every((n) => typeof n === 'number' && Number.isFinite(n)) ? value as Vec : undefined;
const number = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : 0;

function box(element: unknown, place: (texture: unknown) => number): Box | undefined {
  if (!isData(element) || !isData(element.faces)) return undefined;
  const from = vec(element.from);
  const to = vec(element.to);
  if (!from || !to) return undefined;
  const faces: Box['faces'] = {};
  for (const side of Object.keys(sides) as Side[]) {
    const face = element.faces[side];
    if (!isData(face)) continue;
    const given = Array.isArray(face.uv) && face.uv.length === 4 && face.uv.every((n) => Number.isFinite(n)) ? face.uv as Face['uv'] : undefined;
    // Minecraft counts every texture as 16 wide and 16 high. The `texture_size` that Blockbench adds is only for Blockbench.
    faces[side] = { uv: given ?? sides[side](from, to), turn: number(face.rotation) / 90 & 3, texture: place(face.texture) };
  }
  const { rotation } = element;
  if (!isData(rotation)) return { from, to, faces };
  const angles: Vec = typeof rotation.axis === 'string'
    ? ['x', 'y', 'z'].map((axis) => axis === rotation.axis ? number(rotation.angle) : 0) as Vec
    : [number(rotation.x), number(rotation.y), number(rotation.z)];
  return { from, to, faces, rotation: { origin: vec(rotation.origin) ?? [8, 8, 8], angles, rescale: rotation.rescale === true } };
}

/** The part of the texture a face shows when the model does not say. */
const sides: Record<Side, (from: Vec, to: Vec) => Face['uv']> = {
  north: ([x1, y1], [x2, y2]) => [16 - x2, 16 - y2, 16 - x1, 16 - y1],
  south: ([x1, y1], [x2, y2]) => [x1, 16 - y2, x2, 16 - y1],
  west: ([, y1, z1], [, y2, z2]) => [z1, 16 - y2, z2, 16 - y1],
  east: ([, y1, z1], [, y2, z2]) => [16 - z2, 16 - y2, 16 - z1, 16 - y1],
  up: ([x1, , z1], [x2, , z2]) => [x1, z1, x2, z2],
  down: ([x1, , z1], [x2, , z2]) => [x1, 16 - z2, x2, 16 - z1],
};
