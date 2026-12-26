// Helpers to move the options of one plugin's configs to where another one expects them.
import { type Data, isData } from './yaml';

export const at = (data: unknown, path: string) => path.split('.').reduce<unknown>((value, key) => isData(value) ? value[key] : undefined, data);
/** Takes an option out, so that what stays behind is what was not converted. */
export function take(data: Data, path: string): unknown {
  const keys = path.split('.');
  const last = keys.pop()!;
  const parent = keys.length ? at(data, keys.join('.')) : data;
  if (!isData(parent) || !(last in parent)) return undefined;
  const value = parent[last];
  delete parent[last];
  return value;
}
export const takeText = (data: Data, ...paths: string[]) => {
  let found: string | undefined;
  for (const path of paths) {
    const value = take(data, path);
    if (found === undefined && (typeof value === 'string' || typeof value === 'number')) found = String(value);
  }
  return found;
};
export const takeNumber = (data: Data, path: string) => {
  const value = Number(take(data, path) ?? NaN);
  return Number.isFinite(value) ? value : undefined;
};
/** The options that are left, such as `events.interact`. */
export function left(data: Data, inside: string[] = [], depth = 2): string[] {
  return Object.entries(data).flatMap(([key, value]) => {
    const path = [...inside, key];
    if (!isData(value)) return [path.join('.')];
    if (depth > path.length) return left(value, path, depth);
    return hasValue(value) ? [path.join('.')] : [];
  });
}
const hasValue = (data: Data): boolean => Object.values(data).some((value) => !isData(value) || hasValue(value));
export const texts = (value: unknown): string[] => Array.isArray(value) ? value.map(String) : value === undefined || value === null || isData(value) ? [] : [String(value)];
export const copy = (value: unknown): unknown => Array.isArray(value) ? value.map(copy) : isData(value) ? Object.fromEntries(Object.entries(value).map(([key, each]) => [key, copy(each)])) : value;
export const merge = (base: Data, over: Data): Data => {
  const both = copy(base) as Data;
  for (const [key, value] of Object.entries(over)) both[key] = isData(value) && isData(both[key]) ? merge(both[key], value) : copy(value);
  return both;
};
/** Leaves out what has no value. */
export const some = (data: Data): Data | undefined => {
  const kept = Object.entries(data).filter(([, value]) => value !== undefined);
  return kept.length ? Object.fromEntries(kept) : undefined;
};
export const round = (value: number) => Math.round(value * 1000) / 1000 || 0;

const colors: Record<string, string> = {
  0: 'black', 1: 'dark_blue', 2: 'dark_green', 3: 'dark_aqua', 4: 'dark_red', 5: 'dark_purple', 6: 'gold', 7: 'gray', 8: 'dark_gray', 9: 'blue',
  a: 'green', b: 'aqua', c: 'red', d: 'light_purple', e: 'yellow', f: 'white', k: 'obfuscated', l: 'bold', m: 'strikethrough', n: 'underlined', o: 'italic', r: 'reset',
};
/** `&aRuby` becomes `<green>Ruby`. */
export const miniMessage = (text: string) => text
  .replace(/[&§]x((?:[&§][0-9a-f]){6})/gi, (_, hex: string) => `<#${hex.replace(/[&§]/g, '')}>`)
  .replace(/[&§]#([0-9a-f]{6})/gi, '<#$1>')
  .replace(/[&§]([0-9a-fk-or])/gi, (_, code: string) => `<${colors[code.toLowerCase()]}>`);
