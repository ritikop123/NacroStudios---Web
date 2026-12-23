// The four islands visitors fly past. Each function returns a World 48 blocks wide and deep.
import { World, hash, noise } from './voxels.mjs';

// `kind` picks the surface pattern in src/components/world/shader.ts.
const mat = (kind, hex, hex2 = hex) => ({ kind, hex, hex2 });
const rough = (hex) => mat(0, hex), sheet = (hex) => mat(1, hex), brick = (hex) => mat(2, hex), plank = (hex) => mat(3, hex), glow = (hex) => mat(4, hex);
const M = {
  turf: mat(5, '#6b4433', '#79ad58'), soil: rough('#6b4433'), stone: rough('#747a7c'), dark: rough('#50575a'), gem: glow('#5fd6c0'),
  path: rough('#cdb892'), pave: brick('#d6cfc0'), wall: brick('#ede6d8'), base: brick('#8d9290'), snow: rough('#f4f6f6'),
  patina: sheet('#4fae9b'), patinaDark: sheet('#36877a'), copper: sheet('#d9703f'), copperDark: sheet('#a94f2a'), gold: sheet('#e9b34e'),
  steel: sheet('#56646a'), steelDark: sheet('#333f44'), beam: rough('#5b3a28'), planks: plank('#b07a48'), glass: glow('#ffb347'), lamp: glow('#ffc466'),
  portal: glow('#7ff0dc'), portalDeep: glow('#3cc4b2'), ember: glow('#ff8a4a'), water: mat(6, '#2f9fb0'),
  leafA: rough('#dd7a45'), leafB: rough('#e9a05a'), leafC: rough('#4c9668'), leafD: rough('#c4553a'),
  white: rough('#f7f6f0'), ink: rough('#22302f'), skin: rough('#c98f6b'), teal: rough('#2f8c80'), red: rough('#c4472e'),
};
const S = 48, C = 24, G = 24; // width, centre, ground level
const LEAVES = [M.leafA, M.leafB, M.leafC, M.leafD];

function island(height, radius = 22) {
  const w = new World(S, 72, S);
  const top = (x, z) => G + Math.round(height(x, z));
  for (let x = 0; x < S; x++) for (let z = 0; z < S; z++) {
    const r = Math.hypot(x - C + 0.5, z - C + 0.5) / (radius * (0.84 + 0.3 * noise(x / 6, z / 6, 3)));
    if (r > 1) continue;
    const t = top(x, z), deep = Math.floor((1 - r ** 1.7) * 15 * (0.6 + 0.8 * noise(x / 4, z / 4, 8))) + 2;
    for (let y = G - deep; y < t; y++) {
      const d = t - y;
      w.set(x, y, z, d === 1 ? M.turf : d < 4 ? M.soil : hash(x >> 1, y >> 1, z >> 1) > 0.965 ? M.gem : hash(x >> 1, y >> 1, z >> 1, 2) > 0.6 ? M.dark : M.stone);
    }
  }
  return { w, top, land: (x, z) => w.get(x, top(x, z) - 1, z) > 0 };
}
function tree(w, x, y, z, tall, leaf) {
  w.box(x, y, z, x, y + tall, z, M.beam);
  for (let dy = -1; dy <= 3; dy++) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
    const r = dy === 3 ? 1 : dy === 2 ? 1.6 : 2.4;
    if (Math.hypot(dx, dz) <= r + hash(x + dx, dy, z + dz) * 0.5) w.set(x + dx, y + tall + dy, z + dz, leaf);
  }
}
const person = (w, x, y, z, shirt) => { w.set(x, y, z, M.ink); w.set(x, y + 1, z, shirt); w.set(x, y + 2, z, M.skin); };
function lamp(w, x, y, z, h = 3) { w.box(x, y, z, x, y + h, z, M.beam); w.set(x, y + h + 1, z, M.lamp); w.light(x + 0.5, y + h + 1.5, z + 0.5, '#ffb765', 1.5, 11); }
function stall(w, x, y, z, color) {
  for (const [a, b] of [[0, 0], [5, 0], [0, 3], [5, 3]]) w.box(x + a, y, z + b, x + a, y + 3, z + b, M.beam);
  w.box(x + 1, y, z + 2, x + 4, y, z + 2, M.planks);
  w.box(x + 1, y + 1, z + 2, x + 4, y + 1, z + 2, (i) => [M.gold, M.portal, M.copper, M.patina][(i + x) % 4]);
  w.box(x - 1, y + 5, z, x + 6, y + 5, z + 2, (i) => ((i - x + 8) % 2 ? color : M.white));
  w.box(x - 1, y + 4, z + 3, x + 6, y + 4, z + 4, (i) => ((i - x + 8) % 2 ? color : M.white));
}
function roof(w, x0, z0, x1, z1, y, main, trim) {
  for (let i = 0; x0 + i <= x1 - i && z0 + i <= z1 - i; i++) w.box(x0 + i, y + i, z0 + i, x1 - i, y + i, z1 - i, (a, b, c) => (i === 0 || hash(a, b, c, 8) > 0.92 ? trim : main));
}
function wood(w, land, top, spots) { spots.forEach(([x, z, t], i) => { if (land(x, z)) tree(w, x, top(x, z), z, t, LEAVES[i % 4]); }); }

/** Server setups: a spawn town with a copper-domed hall. */
export function setups() {
  const { w, top, land } = island(() => 0, 25);
  w.box(9, G - 1, 20, 38, G - 1, 36, (x, y, z) => (land(x, z) ? (hash(x, z, 4) > 0.94 ? M.turf : M.pave) : null));
  w.startBuild();
  for (const [x0, x1] of [[7, 18], [30, 41]]) {
    w.box(x0, G, 11, x1, G + 1, 17, M.base); w.box(x0, G + 2, 11, x1, G + 8, 17, M.wall);
    for (let x = x0; x <= x1; x += 4) w.box(x, G, 18, x, G + 8, 18, M.beam);
    for (let x = x0 + 2; x < x1; x += 4) { w.box(x, G + 3, 17, x, G + 6, 17, M.glass); w.box(x, G + 3, 11, x, G + 6, 11, M.glass); }
    for (const z of [13, 15]) w.box(x0 === 7 ? x0 : x1, G + 3, z, x0 === 7 ? x0 : x1, G + 6, z, M.glass);
    w.light((x0 + x1) / 2, G + 5, 20, '#ffb765', 1.2, 10);
    roof(w, x0 - 1, 10, x1 + 1, 19, G + 9, M.patina, M.copper);
  }
  w.box(19, G, 10, 29, G + 17, 19, M.wall); w.box(19, G, 10, 29, G + 1, 19, M.base);
  for (const x of [19, 29]) for (const z of [9, 20]) w.box(x, G, z, x, G + 18, z, M.base);
  w.box(18, G + 12, 9, 30, G + 12, 20, M.copper); w.box(18, G + 18, 8, 30, G + 18, 21, M.copper);
  for (const x of [21, 24, 27]) for (const z of [10, 19]) w.box(x, G + 14, z, x, G + 16, z, M.glass);
  for (const z of [12, 15, 17]) for (const x of [19, 29]) w.box(x, G + 14, z, x, G + 16, z, M.glass);
  [5.6, 5.6, 5.2, 4.6, 3.7, 2.4, 1].forEach((r, i) => {
    for (let x = 17; x <= 31; x++) for (let z = 7; z <= 22; z++) if (Math.hypot(x - 24, z - 14.5) <= r) w.set(x, G + 19 + i, z, (x - 24) % 3 === 0 ? M.patinaDark : M.patina);
  });
  w.box(24, G + 26, 14, 24, G + 30, 14, M.copper); w.set(24, G + 31, 14, M.gold);
  w.box(20, G, 20, 28, G + 9, 20, M.copper); w.box(21, G, 20, 27, G + 8, 20, (x, y) => ((x + y) % 3 ? M.portal : M.portalDeep));
  w.light(24.5, G + 4, 23, '#5fe6d0', 3, 16);
  w.box(19, G, 21, 29, G, 22, M.base);
  stall(w, 10, G, 27, M.red); stall(w, 31, G, 27, M.teal); stall(w, 14, G, 34, M.teal); stall(w, 28, G, 34, M.red);
  [[22, 28, M.teal], [26, 31, M.red], [20, 32, M.gold], [30, 24, M.white], [24, 37, M.red]].forEach(([x, z, s]) => person(w, x, G, z, s));
  [[19, 26], [29, 26], [22, 40], [27, 40], [8, 24], [40, 24]].forEach(([x, z]) => land(x, z) && lamp(w, x, G, z));
  wood(w, land, top, [[5, 27, 3], [43, 26, 4], [8, 35, 4], [40, 35, 3], [14, 6, 4], [34, 6, 4], [24, 4, 5], [42, 14, 5], [5, 17, 4]]);
  return w;
}

/** Plugins: a machine with cartridges docking into a glowing core. */
export function plugins() {
  const { w, top, land } = island((x, z) => (Math.hypot(x - C, z - C) > 17 ? noise(x / 5, z / 5, 4) * 3 : 0));
  for (let x = 0; x < S; x++) for (let z = 0; z < S; z++) { const r = Math.hypot(x - 23.5, z - 23.5); if (r < 16 && land(x, z)) w.set(x, G - 1, z, r > 14.8 ? M.copperDark : M.base); }
  w.startBuild();
  w.box(16, G, 16, 31, G + 2, 31, M.steelDark); w.box(17, G + 3, 17, 30, G + 3, 30, M.copper);
  w.box(20, G + 4, 20, 27, G + 23, 27, M.portal); // core
  for (const x of [19, 28]) for (const z of [19, 28]) w.box(x, G + 4, z, x, G + 24, z, M.steel);
  for (const y of [4, 10, 17, 24]) w.box(18, G + y, 18, 29, G + y, 29, y === 24 ? M.copper : M.steel);
  for (let y = 5; y < 24; y += 1) if (y % 3 === 0) w.box(20, G + y, 20, 27, G + y, 27, M.portalDeep);
  roof(w, 18, 18, 29, 29, G + 25, M.patina, M.copper); w.box(23, G + 31, 23, 24, G + 36, 24, M.steel); w.box(23, G + 37, 23, 24, G + 38, 24, M.ember);
  // Cartridges at each side, on arms.
  [[1, 0, 6, M.patina], [0, 1, 6, M.copper], [-1, 0, 6, M.gold], [0, -1, 6, M.patina], [1, 0, 13, M.copper], [0, 1, 13, M.patina], [-1, 0, 13, M.patina], [0, -1, 13, M.gold]].forEach(([dx, dz, y, m], i) => {
    const gap = 9 + (i % 3), cx = Math.round(23.5 + dx * gap - 0.5), cz = Math.round(23.5 + dz * gap - 0.5);
    w.box(Math.min(cx, 23), G + y + 1, Math.min(cz, 23), Math.max(cx, 24), G + y + 1, Math.max(cz, 24), (x, yy, z) => (x > 18 && x < 29 && z > 18 && z < 29 ? w.mats[w.get(x, yy, z)] : M.steelDark));
    w.box(cx - 2, G + y - 1, cz - 2, cx + 3, G + y + 4, cz + 3, m);
    w.box(cx - 1, G + y, cz - 1, cx + 2, G + y + 3, cz + 2, m);
    const f = dx + dz > 0 ? 3 : -2;
    if (dx) w.box(cx + f, G + y, cz - 1, cx + f, G + y + 3, cz + 2, M.lamp); else w.box(cx - 1, G + y, cz + f, cx + 2, G + y + 3, cz + f, M.lamp);
    w.light(cx + 0.5 + dx * 6, G + y + 2, cz + 0.5 + dz * 6, '#ffb765', 1, 10);
  });
  for (const [x, z] of [[24, 34], [34, 24], [13, 24], [24, 13]]) w.light(x, G + 9, z, '#5fe6d0', 3.4, 17);
  for (const [x, z] of [[11, 11], [36, 11], [11, 36], [36, 36]]) {
    w.box(x - 1, G, z - 1, x + 1, G + 5, z + 1, M.steel); w.box(x - 1, G + 6, z - 1, x + 1, G + 6, z + 1, M.copper); w.set(x, G + 7, z, M.ember); w.light(x + 0.5, G + 8.5, z + 0.5, '#ff8a4a', 1.6, 10);
    for (let k = 1; k < 6; k++) w.set(x + (x < C ? k : -k), G, z + (z < C ? k : -k), M.copper);
  }
  [[30, 37, M.red], [17, 37, M.teal], [38, 30, M.gold]].forEach(([x, z, s]) => person(w, x, G, z, s));
  wood(w, land, top, [[5, 24, 2], [42, 20, 3], [24, 43, 2], [20, 4, 3]]);
  return w;
}

/** Maps and builds: a mountain, a waterfall and a keep. */
export function maps() {
  const height = (x, z) => 25 * Math.exp(-(((x - 15) / 7.5) ** 2) - ((z - 14) / 7.5) ** 2) + 9 * Math.exp(-(((x - 33) / 7) ** 2) - ((z - 13) / 6) ** 2) + noise(x / 5, z / 5, 6) * 2.6 - 0.5;
  const { w, top, land } = island(height, 25);
  for (let x = 0; x < S; x++) for (let z = 0; z < S; z++) {
    if (!land(x, z)) continue;
    const t = top(x, z);
    for (let y = G; y < t; y++) if (t - G > 7) w.set(x, y, z, y > G + 17 + hash(x, z) * 3 ? M.snow : hash(x, y, z) > 0.55 ? M.stone : M.dark);
  }
  // River from the mountain to the edge.
  for (let z = 17; z < S; z++) for (let dx = 0; dx < 3; dx++) {
    const x = 20 + dx + Math.round(Math.sin(z / 5) * 2);
    if (!land(x, z)) continue;
    const t = Math.max(G, top(x, z)), next = Math.max(G, top(x, Math.min(S - 1, z + 1)));
    for (let y = t; y < t + 3; y++) if (w.get(x, y, z)) w.set(x, y, z, null);
    w.box(x, Math.min(next, t) - 2, z, x, t - 1, z, M.water);
    if (!land(x, z + 1)) w.box(x, G - 14, z + 1, x, t - 1, z + 1, (a, y) => (hash(a, y) > (y - G + 15) / 9 ? null : M.water));
  }
  w.startBuild();
  const y = Math.min(top(33, 13), top(30, 10)) - 1; // keep
  w.box(27, y - 4, 7, 39, y, 18, M.base); w.box(28, y + 1, 8, 38, y + 6, 17, M.wall); w.box(30, y + 1, 10, 36, y + 11, 15, M.wall);
  for (let x = 28; x <= 38; x += 2) for (const z of [8, 17]) w.set(x, y + 7, z, M.wall);
  for (const x of [27, 38]) for (const z of [7, 17]) { w.box(x, y - 3, z, x + 1, y + 11, z + 1, M.wall); roof(w, x - 1, z - 1, x + 2, z + 2, y + 12, M.patina, M.copper); w.set(x, y + 9, z + 1, M.glass); }
  roof(w, 29, 9, 37, 16, y + 12, M.patina, M.copper);
  w.box(32, y + 1, 17, 34, y + 4, 17, M.glass); for (const x of [31, 33, 35]) w.box(x, y + 8, 15, x, y + 9, 15, M.glass); w.light(33.5, y + 3, 20, '#ffb765', 2.2, 12);
  w.box(17, G, 32, 27, G, 34, (x, yy, z) => (Math.abs(z - 33) < 2 ? M.planks : null)); // bridge
  for (const [x, z] of [[8, 30], [32, 32], [36, 27]]) { // cottages
    const h = top(x + 2, z + 2); w.box(x, h - 1, z, x + 5, h + 3, z + 4, M.wall); w.box(x + 2, h, z + 4, x + 3, h + 1, z + 4, M.beam); w.set(x + 1, h + 2, z + 4, M.glass); w.set(x + 4, h + 2, z + 4, M.glass);
    roof(w, x - 1, z - 1, x + 6, z + 5, h + 4, M.copper, M.copperDark); w.light(x + 3, h + 2, z + 7, '#ffb765', 1.3, 9);
  }
  wood(w, land, top, [[5, 23, 3], [10, 39, 4], [27, 40, 3], [41, 22, 4], [29, 26, 3], [14, 27, 3], [40, 35, 3], [27, 22, 4], [16, 42, 2], [34, 40, 4], [9, 26, 2]]);
  [[30, 30, M.red], [16, 35, M.teal]].forEach(([x, z, s]) => person(w, x, top(x, z), z, s));
  return w;
}

/** Custom work: a tower going up inside its scaffold, with a crane. */
export function custom() {
  const { w, top, land } = island((x, z) => (Math.hypot(x - C, z - C) > 16 ? noise(x / 5, z / 5, 9) * 2.5 : 0));
  for (let x = 0; x < S; x++) for (let z = 0; z < S; z++) if (Math.hypot(x - 23, z - 24) < 14 && land(x, z)) w.set(x, G - 1, z, hash(x, z) > 0.7 ? M.soil : M.path);
  w.startBuild();
  w.box(15, G, 16, 30, G + 1, 31, M.base);
  for (let y = 2; y < 27; y++) for (let x = 16; x < 30; x++) for (let z = 17; z < 31; z++) {
    const r = Math.hypot(x - 22.5, z - 23.5);
    if (r > 6.6 || r < 4.6) continue;
    if (y > 18 && hash(x >> 1, y >> 1, z >> 1) < (y - 18) / 8) continue;
    const win = y % 7 > 2 && y % 7 < 6 && (x === 22 || x === 23 || z === 23 || z === 24);
    w.set(x, G + y, z, y % 7 === 0 ? M.copper : win ? M.glass : M.wall);
  }
  w.box(21, G + 1, 30, 24, G + 5, 30, M.portal); w.light(23, G + 4, 33, '#5fe6d0', 2.4, 13);
  for (const x of [14, 31]) for (const z of [15, 32]) w.box(x, G, z, x, G + 24, z, M.beam);
  for (const y of [8, 16, 24]) { // scaffold decks
    w.box(14, G + y, 15, 31, G + y, 32, (x, yy, z) => (x < 16 || x > 29 || z < 17 || z > 30 ? M.planks : w.mats[w.get(x, yy, z)]));
    lamp(w, 15, G + y + 1, 32, 1); lamp(w, 30, G + y + 1, 16, 1);
  }
  [[18, 8, M.red], [28, 16, M.teal], [20, 24, M.gold]].forEach(([x, y, s]) => person(w, x, G + y + 1, 31, s));
  // Crane.
  w.box(37, G - 1, 20, 39, G, 22, M.steelDark); w.box(38, G + 1, 21, 38, G + 36, 21, (x, y) => (y % 3 ? M.gold : M.copperDark));
  w.box(18, G + 36, 21, 44, G + 36, 21, (x) => (x % 3 ? M.gold : M.copperDark)); w.box(42, G + 33, 20, 44, G + 35, 22, M.steelDark); w.box(37, G + 33, 20, 39, G + 35, 22, M.glass);
  w.box(22, G + 31, 21, 22, G + 35, 21, M.ink); w.box(20, G + 28, 19, 24, G + 30, 23, M.copper);
  w.box(8, G, 24, 11, G + 2, 27, M.wall); w.box(9, G + 3, 25, 10, G + 3, 26, M.wall); w.box(10, G, 34, 14, G + 1, 36, M.planks); w.box(33, G, 32, 36, G + 1, 35, M.copper);
  person(w, 12, G, 30, M.teal); person(w, 27, G, 37, M.red); lamp(w, 33, G, 38); lamp(w, 12, G, 20);
  wood(w, land, top, [[5, 21, 3], [22, 4, 4], [40, 12, 3], [42, 30, 2], [22, 43, 2]]);
  return w;
}
