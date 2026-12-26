/** What an item becomes. The visitor can pick the first three; the others come from a Nexo config and stay as they are. */
export type Kind = 'item' | 'tool' | 'furniture' | 'block' | 'armor' | 'template';
export const choosable: Kind[] = ['item', 'tool', 'furniture'];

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
};

export type Level = 'skipped' | 'missing' | 'check' | 'warning' | 'error';
/** One finding and the places it is about. */
export type Finding = { level: Level; text: string; where: string[] };
export type Summary = { items: number; glyphs: number; recipes: number; models: number; textures: number };
export type Report = { converted: Summary; findings: Finding[] };

export type PackType = 'nexo' | 'models';
export type Analysis = { type: PackType; name: string; rows: Row[]; report: Report; materials: string[] };

export type Problem = 'notArchive' | 'encrypted' | 'corrupted' | 'tooMany' | 'tooBig' | 'oraxen' | 'itemsadder' | 'unsupported' | 'empty' | 'sevenZip';
/** A pack that cannot be converted, for a reason the visitor can be told. */
export class PackError extends Error {
  constructor(readonly problem: Problem, readonly detail = '') { super(problem); }
}

export type Vec = [number, number, number];
export type Side = 'north' | 'south' | 'east' | 'west' | 'up' | 'down';
export type Face = { uv: [number, number, number, number]; turn: number; /** Index in `textures`, or -1 when it is missing. */ texture: number };
export type Box = { from: Vec; to: Vec; rotation?: { origin: Vec; angles: Vec; rescale: boolean }; faces: Partial<Record<Side, Face>> };
export type Picture = { png: Uint8Array<ArrayBuffer>; /** The file holds several frames below each other. */ animated: boolean };
export type Preview =
  | { kind: 'model'; boxes: Box[]; textures: Picture[]; turn: Vec }
  | { kind: 'flat'; textures: Picture[] }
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
