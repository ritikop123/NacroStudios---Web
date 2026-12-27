/** What an item becomes. `block`, `armor` and `template` come from a Nexo config and stay as they are. */
export type Kind = 'item' | 'tool' | 'back' | 'elytra' | 'furniture' | 'block' | 'armor' | 'template';
/** What the visitor can pick. An elytra also needs a texture for it in the pack. */
export const choosable: Kind[] = ['item', 'tool', 'back', 'furniture'];
export const kindsFor = ({ bare, elytra }: Row): Kind[] => bare ? ['item', 'tool'] : elytra ? [...choosable, 'elytra'] : choosable;

/** One item in the visitor's table. */
export type Row = {
  /** Its place in the pack. It stays the same when the ID changes. */
  key: number;
  id: string;
  /** MiniMessage, shown as plain text. */
  name: string;
  /** A Bukkit material. Empty when the item leaves it to its template. */
  material: string;
  kind: Kind;
  /** Left out of the download when false. */
  keep: boolean;
  /** What the checks found, in words. */
  notes: string[];
  /** The model is shrunk to nothing on a player's head. */
  hiddenOnHead?: boolean;
  /** The texture in the pack that this item has as an elytra. */
  elytra?: string;
  /** The `tooltip_style` it has, such as `fire:fire`. */
  tooltip?: string;
  /** Made by us to try a tooltip, so it looks like its base item. */
  bare?: boolean;
  /** How big it is on the back. 1 is the size we worked out. */
  size?: number;
};

/** An emoji or another small picture for in text. */
export type Emoji = {
  /** Its place in the pack. */
  key: number;
  id: string;
  /** What players type for it, such as `:smile:`. Several are split by commas. */
  typed: string;
  /** It is one that players use in chat, and not a picture for a menu. */
  chat: boolean;
  /** Who can use it. Empty is everyone, and without one the plugin gives it its own. */
  permission?: string;
  /** The permission from the pack. */
  before?: string;
  keep: boolean;
};
/** What to try first on the server. */
export type First = { item?: string; tooltip?: string; emoji?: { typed: string; permission: string }; menu: boolean };

export type Level = 'skipped' | 'missing' | 'check' | 'warning' | 'error';
/** One finding and the places it is about. */
export type Finding = { level: Level; text: string; where: string[] };
export type Summary = { items: number; glyphs: number; recipes: number; models: number; textures: number };
export type Report = { converted: Summary; findings: Finding[] };

export type PackType = 'nexo' | 'oraxen' | 'craftengine' | 'itemsadder' | 'models' | 'tooltips' | 'menus';
export type Analysis = { type: PackType; name: string; rows: Row[]; emojis: Emoji[]; report: Report; materials: string[]; /** What the pack has for `tooltip_style`. */ tooltips: string[]; /** It changes the escape menu. */ menu: boolean };

export type Problem = 'notArchive' | 'encrypted' | 'corrupted' | 'tooMany' | 'tooBig' | 'unsupported' | 'empty' | 'sevenZip';
/** A pack that cannot be converted, for a reason the visitor can be told. */
export class PackError extends Error {
  constructor(readonly problem: Problem, readonly detail = '') { super(problem); }
}

export type Vec = [number, number, number];
/** How a model is turned, moved and sized in one place, such as on the head. */
export type Display = { rotation: Vec; translation: Vec; scale: Vec };
export type Side = 'north' | 'south' | 'east' | 'west' | 'up' | 'down';
export type Face = { uv: [number, number, number, number]; turn: number; /** Index in `textures`, or -1 when it is missing. */ texture: number };
export type Box = { from: Vec; to: Vec; rotation?: { origin: Vec; angles: Vec; rescale: boolean }; faces: Partial<Record<Side, Face>> };
export type Picture = { png: Uint8Array<ArrayBuffer>; /** The file holds several frames below each other. */ animated: boolean };
/** How to draw an item: as it is, at this size on the back of a player, placed, only a tooltip, or an emoji. */
export type Shown = 'item' | number | 'placed' | 'glyph' | `tooltip:${string}`;
/** How a picture is stretched: the corners keep their size. In pixels, with the border from the left, clockwise. */
export type Slices = { width: number; height: number; border: [number, number, number, number] };
export type Preview =
  | { kind: 'model'; boxes: Box[]; textures: Picture[]; turn: Vec; /** Drawn on a player, with this `head` position. */ worn?: Display; /** Drawn on the floor beside a player, moved like this: see `standing`. */ stands?: Vec[] }
  | { kind: 'flat'; textures: Picture[] }
  /** The background and the frame, from back to front. */
  | { kind: 'tooltip'; textures: Picture[]; slices: (Slices | undefined)[] }
  | { kind: 'none' };

/** Findings with the same words become one, with a list of places. */
export class Findings {
  private found = new Map<string, { level: Level; text: string; where: Set<string> }>();
  add(level: Level, text: string, where = '') {
    const key = `${level} ${text}`;
    let finding = this.found.get(key);
    if (!finding) this.found.set(key, finding = { level, text, where: new Set() });
    if (where) finding.where.add(where);
  }
  list(): Finding[] { return [...this.found.values()].map(({ level, text, where }) => ({ level, text, where: [...where] })); }
}
