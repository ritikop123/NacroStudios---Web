// IDs, names and materials. Used by the worker and by the table, so both agree on what is wrong.
import { type Finding, Findings, type Kind, type Row } from './types';

export const validId = (id: string) => /^[a-z0-9_]+$/.test(id);
export const cleanId = (text: string) =>
  text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || 'item';

export const words = (text: string) => text.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
/** `asura_card_coin` becomes "Asura Card Coin". */
export const titled = (id: string) => words(id).map((word) => word[0].toUpperCase() + word.slice(1)).join(' ') || id;

const tools = ['sword', 'pickaxe', 'axe', 'shovel', 'hoe'];
/** Looks at whole words, so a pickaxe is never taken for an axe. */
export function guessMaterial(text: string) {
  const all = words(text);
  const tool = tools.find((word) => all.includes(word));
  if (tool) return `NETHERITE_${tool.toUpperCase()}`;
  if (all.includes('bow')) return 'BOW';
  return all.includes('shield') ? 'SHIELD' : 'PAPER';
}
export const isTool = (material: string) => /_(SWORD|PICKAXE|AXE|SHOVEL|HOE)$/.test(material);
export const isArmor = (material: string) => /_(HELMET|CHESTPLATE|LEGGINGS|BOOTS)$/.test(material);
/** Things that belong on a player's back. */
export const wornOnBack = (text: string) => words(text).some((word) => /^(wings?|backpacks?|capes?|quivers?)$/.test(word));

export type IdProblem = 'invalid' | 'twice';
/** What is wrong with the IDs of the items that are kept, by row key. */
export function idProblems(rows: Row[]) {
  const problems = new Map<number, IdProblem>();
  const users = new Map<string, number>();
  for (const { id, keep } of rows) if (keep) users.set(id, (users.get(id) ?? 0) + 1);
  for (const { key, id, keep } of rows) {
    if (!keep) continue;
    if (!validId(id)) problems.set(key, 'invalid');
    else if (users.get(id)! > 1) problems.set(key, 'twice');
  }
  return problems;
}

/** Makes every ID valid and unique. The first item with an ID keeps it. */
export function fixIds(rows: Row[]): Row[] {
  const good = new Set(rows.filter(({ keep, id }) => keep && validId(id)).map(({ id }) => id));
  const used = new Set<string>();
  return rows.map((row) => {
    if (!row.keep) return row;
    let id = row.id;
    if (!validId(id) || used.has(id)) {
      const base = cleanId(id);
      id = base;
      for (let n = 2; used.has(id) || good.has(id); n++) id = `${base}_${n}`;
    }
    used.add(id);
    return id === row.id ? row : { ...row, id };
  });
}

/** Puts the prefix before the IDs that do not have it yet. */
export function prefixIds(rows: Row[], text: string): Row[] {
  const prefix = `${cleanId(text)}_`;
  return rows.map((row) => row.id.startsWith(prefix) ? row : { ...row, id: prefix + row.id });
}

/** The type and the base item go together: a tool needs a tool, and furniture is placed from something harmless. */
export function withKind(row: Row, kind: Kind): Row {
  if (row.kind === kind) return row;
  let { material } = row;
  if (kind === 'tool' && !isTool(material)) {
    const guess = guessMaterial(row.id);
    material = isTool(guess) ? guess : 'NETHERITE_SWORD';
  }
  if (kind === 'elytra') material = 'ELYTRA';
  else if (row.kind === 'elytra' && kind !== 'tool' || kind !== 'tool' && isTool(material)) material = 'PAPER';
  return { ...row, kind, material };
}
export function withMaterial(row: Row, text: string): Row {
  const material = text.trim().toUpperCase().replace(/^MINECRAFT:/, '').replace(/[\s-]+/g, '_');
  const free = row.kind === 'item' || row.kind === 'tool';
  return { ...row, material, kind: free ? isTool(material) ? 'tool' : 'item' : row.kind };
}
export const validMaterial = (row: Row) => /^[A-Z][A-Z0-9_]*$/.test(row.material) || (row.kind === 'template' && !row.material);

/** What to know about how an item looks on a player. It depends on the type that is chosen. */
export function wornNote({ id, kind, hiddenOnHead }: Row): string | undefined {
  if (kind === 'back') return 'Worn on the back, in the helmet slot. It tilts when the player looks up or down';
  if (kind === 'elytra') return 'Worn in the chestplate slot, in the shape of Minecraft’s own elytra';
  if (kind !== 'item' && kind !== 'tool') return undefined;
  if (wornOnBack(id)) return 'Works in the hand. To make it wearable, choose “Worn on back” as its type';
  return hiddenOnHead ? 'Invisible when worn on the head, because the head size in the model is 0' : undefined;
}
export function wornFindings(rows: Row[]): Finding[] {
  const findings = new Findings();
  for (const row of rows) {
    const note = row.keep && wornNote(row);
    if (note) findings.add('warning', note, row.id);
  }
  return findings.list();
}
