// The five islands visitors fly past. Each function returns a World 48 blocks wide and deep.
import { World, hash, noise } from './voxels.mjs';

// `kind` picks the surface pattern in src/components/world/shader.ts.
const mat = (kind, hex, hex2 = hex) => ({ kind, hex, hex2 });
const rough = (hex) => mat(0, hex), sheet = (hex) => mat(1, hex), brick = (hex) => mat(2, hex), plank = (hex) => mat(3, hex), glow = (hex) => mat(4, hex);
const M = {
  turf: mat(5, '#6b4433', '#79ad58'), soil: rough('#6b4433'), stone: rough('#747a7c'), dark: rough('#50575a'), gem: glow('#5fd6c0'),
  path: rough('#cdb892'), pave: brick('#d6cfc0'), wall: brick('#ede6d8'), base: brick('#8d9290'),
  patina: sheet('#4fae9b'), patinaDark: sheet('#36877a'), copper: sheet('#d9703f'), copperDark: sheet('#a94f2a'), gold: sheet('#e9b34e'),
  steel: sheet('#56646a'), steelDark: sheet('#333f44'), beam: rough('#5b3a28'), planks: plank('#b07a48'), glass: glow('#ffb347'), lamp: glow('#ffc466'),
  portal: glow('#7ff0dc'), portalDeep: glow('#3cc4b2'), ember: glow('#ff8a4a'),
  leafA: rough('#dd7a45'), leafB: rough('#e9a05a'), leafC: rough('#4c9668'), leafD: rough('#c4553a'),
  rack: mat(7, '#1c282b', '#4fe0c4'), rackB: mat(7, '#1c282b', '#ff9a57'), slot: rough('#8a9698'), panel: sheet('#c3cccb'), panelDark: sheet('#8d9a9b'),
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

/** Menus: a chest opening into a giant menu full of items. */
export function menus() {
  const { w, top, land } = island((x, z) => (Math.hypot(x - C, z - C) > 18 ? noise(x / 5, z / 5, 5) * 2.4 : 0));
  for (let x = 0; x < S; x++) for (let z = 0; z < S; z++) if (Math.hypot(x - 24, z - 24) < 17 && land(x, z)) w.set(x, G - 1, z, hash(x, z, 6) > 0.92 ? M.turf : M.pave);
  w.startBuild();
  // Chest: planks, dark edges, a gold latch and the lid tipped back.
  const chest = (x, y) => (x === 12 || x === 35 || y === G || y === G + 8 ? M.beam : M.planks);
  w.box(12, G, 17, 35, G + 8, 30, chest); w.box(14, G + 7, 19, 33, G + 8, 28, null); w.box(14, G + 6, 19, 33, G + 6, 28, M.lamp);
  w.box(22, G + 5, 31, 25, G + 8, 31, M.gold);
  for (let i = 0; i < 9; i++) w.box(12, G + 9 + i, 15 - (i >> 2), 35, G + 9 + i, 16 - (i >> 2), (x) => (x === 12 || x === 35 || i === 8 ? M.beam : M.planks));
  w.light(24, G + 11, 32, '#ffb765', 2.6, 14);
  // Menu: six by four slots of three blocks, one of them highlighted.
  const x0 = 12, y0 = G + 13, z = 24;
  w.box(x0 - 1, y0 - 1, z - 1, x0 + 25, y0 + 20, z, M.panel);
  w.box(x0 - 1, y0 - 1, z, x0 + 25, y0 - 1, z, M.panelDark); w.box(x0 + 1, y0 + 18, z, x0 + 11, y0 + 18, z, M.ink);
  const items = [
    ['..a.a.b..', M.portal, M.beam], ['.a.aaa.a.', M.gem], ['a.aaaa.a.', M.red], ['.a.aba.a.', M.gold, M.ember], ['aaa.b..b.', M.steel, M.beam], ['aaaabaaaa', M.planks, M.gold],
    ['aa.a.a.aa', M.copper], ['.a.aaabbb', M.leafC, M.beam], ['aaabbbaaa', M.teal, M.white], ['..aa.aaa.', M.leafB], ['.b.aaaaaa', M.red, M.beam], ['.a.a.a.a.', M.gold],
  ];
  for (let row = 0; row < 4; row++) for (let col = 0; col < 6; col++) {
    const sx = x0 + 1 + col * 4, sy = y0 + 13 - row * 4, item = items[(row * 6 + col * 5 + row) % items.length], hot = row === 1 && col === 3;
    w.box(sx, sy, z, sx + 2, sy + 2, z, hot ? M.portalDeep : M.slot);
    if ((row * 7 + col * 3) % 8 === 5 && !hot) continue; // a few empty slots
    for (let i = 0; i < 9; i++) { const c = item[0][i]; if (c !== '.') w.set(sx + (i % 3), sy + 2 - Math.floor(i / 3), z + 1, c === 'a' ? item[1] : item[2]); }
  }
  [[18, 36, M.red], [30, 36, M.teal], [38, 28, M.gold]].forEach(([x, zz, s]) => person(w, x, G, zz, s));
  [[9, 32], [39, 33], [10, 16], [38, 15]].forEach(([x, zz]) => lamp(w, x, G, zz));
  wood(w, land, top, [[5, 24, 3], [43, 23, 4], [22, 5, 4], [14, 41, 2], [34, 41, 2], [33, 6, 3]]);
  return w;
}

/** Custom configs: a control desk of sliders and switches, geared to the machinery behind it. */
export function configs() {
  const { w, top, land } = island((x, z) => (Math.hypot(x - C, z - C) > 18 ? noise(x / 5, z / 5, 9) * 2.4 : 0));
  for (let x = 0; x < S; x++) for (let z = 0; z < S; z++) if (Math.hypot(x - 24, z - 24) < 17 && land(x, z)) w.set(x, G - 1, z, M.base);
  w.startBuild();
  // Desk, stepping down towards the front.
  const deck = (z) => G + 8 - Math.floor((z - 20) / 3);
  for (let z = 20; z <= 34; z++) w.box(9, G, z, 38, deck(z), z, (x, y) => (x === 9 || x === 38 ? M.copper : y === deck(z) ? M.steel : M.steelDark));
  // Sliders: the lit part of each track ends at its knob.
  [0.75, 0.35, 0.9, 0.55, 0.2].forEach((value, i) => {
    const x = 12 + i * 4, knob = Math.round(33 - value * 12);
    for (let z = 21; z <= 33; z++) w.set(x, deck(z) + 1, z, z >= knob ? M.portal : M.ink);
    w.box(x - 1, deck(knob) + 1, knob - 1, x + 1, deck(knob - 1) + 2, knob, [M.copper, M.gold, M.white, M.copper, M.gold][i]);
  });
  for (let i = 0; i < 4; i++) { // switches
    const z = 21 + i * 3, on = i !== 2;
    w.box(32, deck(z) + 1, z, 36, deck(z) + 1, z + 1, on ? M.gem : M.ink); w.box(on ? 35 : 32, deck(z) + 1, z, on ? 36 : 33, deck(z) + 2, z + 1, M.white);
  }
  // Gears behind the desk.
  const gear = (cx, cy, z, r, teeth, main, trim, spin = 0) => {
    for (let x = cx - r - 3; x <= cx + r + 3; x++) for (let y = cy - r - 3; y <= cy + r + 3; y++) {
      const d = Math.hypot(x - cx, y - cy), a = Math.atan2(y - cy, x - cx) + spin;
      const tooth = d <= r + 2.3 && Math.cos(a * teeth) > 0.1, spoke = d < r - 2.5 && d > 2.4 && Math.min(Math.abs(Math.sin(a * 2)), 1) * d > 2.2;
      if (y < G || (d > r && !tooth) || spoke) continue;
      w.box(x, y, z, x, y, z + 1, d > r - 1 && d <= r ? trim : main);
    }
    w.box(cx - 1, cy - 1, z + 2, cx + 1, cy + 1, z + 2, M.gold);
  };
  gear(17, G + 19, 14, 9, 10, M.patina, M.patinaDark); gear(34, G + 14, 14, 6, 7, M.copper, M.copperDark, 0.35); gear(33, G + 28, 14, 4, 6, M.gold, M.copper);
  w.box(16, G, 11, 18, G + 19, 13, M.steelDark); w.box(33, G, 11, 35, G + 28, 13, M.steelDark);
  w.light(24, G + 13, 36, '#5fe6d0', 2.2, 18); w.light(24, G + 18, 22, '#ffb765', 2.4, 17);
  [[20, 37, M.red], [29, 37, M.gold]].forEach(([x, z, s]) => person(w, x, G, z, s));
  [[8, 37], [40, 36], [7, 17], [41, 17]].forEach(([x, z]) => land(x, z) && lamp(w, x, G, z));
  wood(w, land, top, [[4, 25, 3], [43, 26, 3], [24, 4, 4], [11, 7, 3], [24, 42, 2]]);
  return w;
}

/** Optimizations: racks and fans under a gauge with its needle in the green. */
export function optimizations() {
  const { w, top, land } = island((x, z) => (Math.hypot(x - C, z - C) > 18 ? noise(x / 5, z / 5, 11) * 2.4 : 0));
  for (let x = 0; x < S; x++) for (let z = 0; z < S; z++) if (Math.hypot(x - 24, z - 24) < 17 && land(x, z)) w.set(x, G - 1, z, (x + z) % 6 === 0 ? M.patinaDark : M.base);
  w.startBuild();
  // Gauge.
  const cx = 24, cy = G + 15;
  w.box(10, G, 14, 38, G + 13, 17, M.steelDark); w.box(9, G + 14, 13, 39, G + 14, 18, M.copper);
  for (let x = cx - 16; x <= cx + 16; x++) for (let y = cy; y <= cy + 16; y++) {
    const d = Math.hypot(x - cx, y - cy), a = 1 - Math.atan2(y - cy, x - cx) / Math.PI;
    if (d > 16.3) continue;
    w.box(x, y, 15, x, y, 16, d > 15 ? M.copper : M.ink);
    if (d > 10.5 && d <= 14.2 && Math.abs((a * 7) % 1 - 0.5) < 0.44) w.set(x, y, 17, a < 0.29 ? M.ember : a < 0.57 ? M.lamp : M.portal);
  }
  for (let i = 0; i <= 11; i += 0.5) w.box(Math.round(cx + Math.cos(0.62) * i), Math.round(cy + Math.sin(0.62) * i), 17, Math.round(cx + Math.cos(0.62) * i) + (i < 7 ? 1 : 0), Math.round(cy + Math.sin(0.62) * i), 18, M.white);
  w.box(cx - 2, cy, 17, cx + 2, cy + 2, 19, M.gold);
  // Racks with fans on top.
  [[9, 23, 9], [18, 26, 7], [27, 26, 7], [36, 23, 9]].forEach(([x, z, h], i) => {
    w.box(x - 3, G, z - 3, x + 3, G + h, z + 3, (a, y, c) => (y === G || y === G + h || (Math.abs(a - x) === 3 && Math.abs(c - z) === 3) ? M.steel : i % 2 ? M.rackB : M.rack));
    for (let a = -3; a <= 3; a++) for (let c = -3; c <= 3; c++) {
      const d = Math.hypot(a, c);
      if (d > 3.4) continue;
      w.set(x + a, G + h + 1, z + c, d > 2.6 ? M.copper : d < 0.5 ? M.gold : a * c > 0 || a === 0 ? M.white : M.ink);
    }
    w.light(x, G + 5, z + 8, i % 2 ? '#ffb765' : '#5fe6d0', 1.5, 11);
  });
  w.box(12, G + 2, 24, 35, G + 2, 24, (x, y, z) => (w.get(x, y, z) ? w.mats[w.get(x, y, z)] : M.copper));
  w.light(24, G + 24, 26, '#5fe6d0', 2.6, 18);
  [[23, 35, M.red], [14, 34, M.teal], [34, 34, M.gold]].forEach(([x, z, s]) => person(w, x, G, z, s));
  [[8, 33], [40, 33]].forEach(([x, z]) => land(x, z) && lamp(w, x, G, z));
  wood(w, land, top, [[4, 21, 3], [44, 21, 3], [24, 5, 4], [13, 7, 4], [35, 7, 4], [20, 42, 2], [31, 41, 2]]);
  return w;
}
