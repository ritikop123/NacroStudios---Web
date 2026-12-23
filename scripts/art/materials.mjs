// Original block textures, 8 by 8 texels, described as small functions.
import { hash, lin } from './engine.mjs';

const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const grain = (tu, tv, x, y, z, amount) => 1 + (hash(tu + x * 8, tv + y * 8, z, 5) - 0.5) * amount;
const mat = (color, extra) => ({ color, ...extra });

export const rough = (hex, amount = 0.35) => {
  const c = lin(hex);
  return mat((u, v, f, x, y, z) => mul(c, grain(u, v, x, y, z, amount)));
};
export const plain = (hex) => rough(hex, 0.08);
export const glow = (hex, power = 1.15) => {
  const c = lin(hex);
  return mat((u, v) => mul(c, u === 0 || v === 0 || u === 7 || v === 7 ? 0.8 : 1), { glow: power });
};
export const blocks = (hex, amount = 0.2) => {
  const c = lin(hex);
  return mat((u, v, f, x, y, z) => {
    const row = Math.floor(v / 4), seam = v % 4 === 0 || (u + row * 4) % 8 === 0;
    return mul(c, seam ? 0.62 : grain(u, v, x, y, z, amount) * (0.9 + 0.2 * hash(x, y * 2 + row, z)));
  });
};
export const planks = (hex) => {
  const c = lin(hex);
  return mat((u, v, f, x, y, z) => mul(c, v % 4 === 0 ? 0.6 : 0.85 + 0.2 * hash(Math.floor(v / 4) + y * 2, z, x >> 1) + 0.12 * hash(u >> 1, v, x)));
};
export const sheet = (hex) => {
  const c = lin(hex);
  return mat((u, v, f, x, y, z) => mul(c, u === 0 || v === 0 ? 0.68 : u === 1 || v === 7 ? 1.18 : 0.93 + 0.12 * hash(x, y, z) + 0.05 * hash(u, v, x)));
};
export const bark = (hex) => {
  const c = lin(hex);
  return mat((u, v, f, x, y) => mul(c, 0.7 + 0.5 * hash(u, (v + y * 8) >> 2, x)));
};
export const turf = (grass, soil) => {
  const g = lin(grass), d = lin(soil);
  return mat((u, v, f, x, y, z) => {
    if (f === 'top') return mul(g, grain(u, v, x, y, z, 0.3) * (0.92 + 0.16 * hash(x, z, 3)));
    return v > 5 - hash(u + x * 8, z, 9) * 2.4 ? mul(g, 0.95) : mul(d, grain(u, v, x, y, z, 0.45));
  });
};
export const ore = (rock, gem) => {
  const r = lin(rock), g = lin(gem);
  return mat((u, v, f, x, y, z) => (hash((u + (v >> 1)) >> 1, v >> 1, x, y) > 0.68 ? mul(g, 1.1) : mul(r, grain(u, v, x, y, z, 0.35))));
};
export const rack = (body, led) => {
  const b = lin(body), l = lin(led);
  return mat((u, v, f, x, y, z) => {
    if (f === 'top') return b;
    if (v % 4 === 0) return mul(b, 0.4);
    if (v % 4 === 2 && u > 0 && u < 7 && hash(u, v, x, y * 7 + z) > 0.5) return mul(l, 5);
    return mul(b, 1.1);
  });
};
export const water = (hex) => {
  const c = lin(hex);
  return mat((u, v, f, x, y, z) => mul(c, f === 'top' ? (hash((x * 8 + u) >> 2, z * 8 + v, 4) > 0.86 ? 1.9 : 1) : 0.8 + 0.25 * hash((x * 8 + u) >> 1, (v + y * 8) >> 3)));
};
