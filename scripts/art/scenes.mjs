import { World, hash, noise } from './engine.mjs';
import * as m from './materials.mjs';

const SOIL_BAND = '#38241e'; // must match --soil in globals.css
const M = {
  turf: m.turf('#6fae5c', '#6b4433'), soil: m.rough('#6b4433', 0.45), stone: m.rough('#6f7476'), dark: m.rough('#4a5053'),
  oreCopper: m.ore('#6f7476', '#e8854f'), oreTeal: m.ore('#6f7476', '#5fd0bb'),
  path: m.rough('#cdb892', 0.25), pave: m.blocks('#d9d3c4', 0.12), wall: m.blocks('#ece5d6', 0.1), base: m.blocks('#8d9290'),
  patina: m.sheet('#4fae9b'), patinaDark: m.sheet('#36877a'), copper: m.sheet('#d9703f'), copperDark: m.sheet('#a94f2a'),
  beam: m.bark('#5b3a28'), planks: { ...m.planks('#b07a48'), keep: true }, glass: m.glow('#ffd48a', 1), lamp: m.glow('#ffe2a4', 1.2),
  portal: m.glow('#8ff5e2', 1.1), portalDeep: m.glow('#4fd3c2', 1.1), water: m.water('#2f9fb0'),
  leafA: m.rough('#dd7a45', 0.5), leafB: m.rough('#e9a05a', 0.5), leafC: m.rough('#4c9668', 0.5), leafD: m.rough('#c4553a', 0.5),
  white: m.plain('#f7f6f0'), ink: m.plain('#22302f'), skin: m.plain('#c98f6b'), teal: m.plain('#2f8c80'), red: m.plain('#c4472e'), gold: m.sheet('#e9b34e'),
  steel: m.sheet('#54605f'), rack: m.rack('#1f2b2c', '#4fe0c4'), rackB: m.rack('#1f2b2c', '#ff9a57'), cable: m.plain('#d9703f'), cloud: m.plain('#ffffff'),
};

function tree(w, x, y, z, tall, leaf) {
  w.box(x, y, z, x, y + tall, z, M.beam);
  const top = y + tall;
  for (let dy = -1; dy <= 3; dy++) {
    const r = dy === 3 ? 1 : dy === 2 ? 1.6 : 2.5;
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++)
      if (Math.hypot(dx, dz) <= r + hash(x + dx, dy, z + dz) * 0.5) w.set(x + dx, top + dy, z + dz, leaf);
  }
}
function person(w, x, y, z, shirt) { w.set(x, y, z, M.ink); w.set(x, y + 1, z, shirt); w.set(x, y + 2, z, M.skin); }
function lamp(w, x, y, z, h = 3) { w.box(x, y, z, x, y + h, z, M.beam); w.set(x, y + h + 1, z, M.lamp); w.light(x + 0.5, y + h + 1.5, z + 1.6, '#ffc470', 0.5, 9); }
function stall(w, x, y, z, color) {
  for (const [a, b] of [[0, 0], [5, 0], [0, 3], [5, 3]]) w.box(x + a, y, z + b, x + a, y + 3, z + b, M.beam);
  w.box(x + 1, y, z + 2, x + 4, y, z + 2, M.planks);
  w.box(x + 1, y + 1, z + 2, x + 4, y + 1, z + 2, (i) => [M.gold, M.portal, M.copper, M.patina][(i + x) % 4]);
  w.box(x - 1, y + 5, z, x + 6, y + 5, z + 2, (i) => ((i - x + 8) % 2 ? color : M.white));
  w.box(x - 1, y + 4, z + 3, x + 6, y + 4, z + 4, (i) => ((i - x + 8) % 2 ? color : M.white));
}
function roof(w, x0, z0, x1, z1, y, main, trim) {
  for (let i = 0; x0 + i <= x1 - i && z0 + i <= z1 - i; i++) w.box(x0 + i, y + i, z0 + i, x1 - i, y + i, z1 - i, i === 0 ? trim : (a, b, c) => (hash(a, b, c, 8) > 0.9 ? trim : main));
}
function arch(w, x, y, z, half, tall, inner) {
  w.box(x - half, y, z, x + half, y + tall, z, M.copper);
  for (const s of [-1, 1]) w.set(x + s * half, y + tall, z, null);
  w.box(x - half + 1, y, z, x + half - 1, y + tall - 1, z, inner);
}

function hero() {
  const W = 96, D = 28, G = 12, w = new World(W, 60, D);
  const river = (z) => 41 + Math.round(Math.sin(z / 5) * 2);
  const height = (x, z) => {
    if (x > 47) return G;
    const slope = Math.max(0, (18 - z) / 18), n = noise(x / 9, z / 8, 2);
    const near = Math.min(1, Math.abs(x - river(z)) / 9);
    return G + Math.floor((n * 3.4 + slope * 1.5) * near);
  };
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
    const h = height(x, z);
    for (let y = 0; y < h; y++) {
      const depth = h - y + noise(x / 4, z / 4, 6) * 2;
      let mat = depth < 1.99 && y === h - 1 ? M.turf : depth < 5.5 ? M.soil : M.stone;
      if (y === h - 1) mat = M.turf;
      if (mat === M.stone && hash(x >> 1, y >> 1, 12) > 0.9 && hash(x, y, 3) > 0.25) mat = hash(x >> 2, y >> 1) > 0.5 ? M.oreCopper : M.oreTeal;
      w.set(x, y, z, mat);
    }
    const r = Math.abs(x - river(z));
    if (r <= 3) { for (let y = G - 1; y < 20; y++) w.set(x, y, z, null); w.box(x, r === 3 ? G - 2 : G - 4, z, x, G - 2, z, M.water); }
  }
  // Caves in the cut face.
  const cave = (cx, cy, rx, ry, glow) => {
    for (let z = D - 6; z < D; z++) for (let y = 1; y < G - 3; y++) for (let x = cx - rx - 1; x <= cx + rx + 1; x++)
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1.05 + hash(x, y) * 0.15) w.set(x, y, z, null);
    w.light(cx + 0.5, cy + 0.6, D - 2, glow, 1.5, 12);
  };
  cave(18, 5, 6, 3, '#ffb25e'); w.box(15, 3, D - 3, 16, 3, D - 3, M.gold); w.set(20, 3, D - 3, M.lamp); person(w, 18, 3, D - 3, M.red);
  cave(74, 5, 8, 3, '#6ff0da'); w.set(70, 3, D - 3, M.portal); w.set(78, 3, D - 4, M.portal); w.set(77, 3, D - 3, M.portalDeep);

  // Plaza and paths.
  w.box(52, G - 1, 9, 90, G - 1, 24, (x, y, z) => (hash(x, z, 4) > 0.93 ? M.turf : M.pave));
  w.box(0, G - 1, 0, 51, G - 1, 0, M.turf);
  for (let x = 0; x < 52; x++) for (let dz = 0; dz < 3; dz++) {
    const z = 20 + dz + Math.round(Math.sin(x / 7));
    if (Math.abs(x - river(z)) <= 4) { w.set(x, G, z, M.planks); if (dz !== 1) { w.set(x, G + 1, dz ? z + 1 : z - 1, x % 2 ? M.beam : null); w.set(x, G, dz ? z + 1 : z - 1, M.beam); } }
    else w.set(x, height(x, z) - 1, z, M.path);
  }
  // Spawn hall with wings, tower and gate.
  const hall = (x0, x1, z0, z1, top) => {
    w.box(x0, G, z0, x1, G + 1, z1, M.base);
    w.box(x0, G + 2, z0, x1, top, z1, M.wall);
    for (let x = x0; x <= x1; x += 4) w.box(x, G, z1 + 1, x, top, z1 + 1, M.beam);
    for (let x = x0 + 2; x < x1; x += 4) w.box(x, G + 3, z1, x, top - 2, z1, M.glass);
  };
  hall(53, 65, 2, 8, G + 8); roof(w, 52, 1, 66, 10, G + 9, M.patina, M.copper);
  hall(77, 89, 2, 8, G + 8); roof(w, 76, 1, 90, 10, G + 9, M.patina, M.copper);
  w.box(66, G, 1, 76, G + 17, 10, M.wall); w.box(66, G, 1, 76, G + 1, 10, M.base);
  for (const x of [66, 76]) w.box(x, G, 11, x, G + 18, 11, M.base);
  w.box(65, G + 12, 1, 77, G + 12, 11, M.copper); w.box(65, G + 18, 0, 77, G + 18, 12, M.copper);
  for (const x of [68, 71, 74]) w.box(x - (x === 71 ? 1 : 0), G + 14, 10, x + (x === 71 ? 1 : 0), G + 16, 10, M.glass);
  for (let i = 0; i <= 6; i++) { // dome
    const r = [5.6, 5.6, 5.2, 4.6, 3.7, 2.4, 1][i];
    for (let x = 64; x <= 78; x++) for (let z = 0; z <= 12; z++) if (Math.hypot(x - 71, z - 6) <= r) w.set(x, G + 19 + i, z, (x - 71) % 3 === 0 ? M.patinaDark : M.patina);
  }
  w.box(71, G + 26, 6, 71, G + 30, 6, M.copper); w.set(71, G + 31, 6, M.gold);
  arch(w, 71, G, 11, 4, 9, (x, y) => ((x + y) % 3 ? M.portal : M.portalDeep));
  w.light(71.5, G + 4, 14, '#6ff0da', 1.6, 15);
  w.box(66, G, 12, 76, G, 13, M.base); w.box(67, G, 14, 75, G, 14, M.pave);
  // Market.
  stall(w, 53, G, 17, M.red); stall(w, 61, G, 21, M.teal); stall(w, 80, G, 18, M.red); stall(w, 88, G, 22, M.teal);
  [[70, 18, M.teal], [73, 20, M.red], [59, 23, M.gold], [77, 23, M.white], [68, 24, M.red], [86, 16, M.teal], [30, 21, M.teal], [42, 21, M.red]].forEach(([x, z, s]) => person(w, x, x < 52 ? (x > 36 ? G + 1 : height(x, z)) : G, z, s));
  [[51, 15], [69, 22], [79, 15], [91, 17]].forEach(([x, z]) => lamp(w, x, G, z));
  [[34, 18], [48, 18]].forEach(([x, z]) => lamp(w, x, height(x, z), z, 2));
  // Trees, kept low on the left so the headline has clear sky.
  const leaves = [M.leafA, M.leafB, M.leafC, M.leafD];
  [[3, 4, 3], [10, 9, 2], [16, 3, 2], [22, 12, 2], [28, 5, 3], [33, 11, 3], [5, 15, 2], [13, 25, 2], [26, 25, 2], [2, 24, 3], [48, 4, 5], [49, 11, 4], [47, 25, 3], [93, 5, 6], [94, 13, 4], [35, 3, 4]]
    .forEach(([x, z, t], i) => tree(w, x, height(x, z), z, t, leaves[i % 4]));
  for (let i = 0; i < 90; i++) { const x = Math.floor(hash(i, 1) * 50), z = Math.floor(hash(i, 2) * D); if (w.get(x, height(x, z) - 1, z) === w.ids.get(M.turf)) w.set(x, height(x, z), z, hash(i, 3) > 0.6 ? M.leafC : null); }
  return {
    world: w,
    view: {
      width: 2880, scale: 30, pitch: Math.PI / 6, top: 38, bottom: -D * 0.5,
      sun: { dir: [-0.62, 0.8, 0.5], color: '#fff0d6', power: 1.15 }, sky: { color: '#cfe9ee', power: 0.62, reach: 9 },
      fade: { color: SOIL_BAND, at: (x, y) => (y === 0 ? 1.1 : Math.max(0, (5.5 - y) / 5)) },
    },
  };
}

function room(paint, glow = '#ffc27a') {
  const W = 34, H = 22, D = 12, w = new World(W, H, D);
  w.box(0, 0, 0, W - 1, H - 1, D - 1, (x, y) => (hash(x >> 1, y >> 1, 12) > 0.93 ? M.oreCopper : hash(x, y, 5) > 0.55 ? M.stone : M.dark));
  for (let z = 2; z < D; z++) for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) {
    const corner = Math.min(x - 3, W - 4 - x) + (H - 4 - y);
    if (corner >= 2) w.set(x, y, z, null);
  }
  w.box(3, 2, 2, W - 4, 2, D - 1, M.planks);
  for (const x of [9, 24]) { w.box(x, H - 5, 6, x, H - 4, 6, M.beam); w.set(x, H - 6, 6, M.lamp); w.light(x + 0.5, H - 5.5, 7.6, glow, 2.6, 20); }
  paint(w, 3);
  return {
    world: w,
    view: {
      width: 1156, scale: 34, pitch: 0.4, top: 15.55, bottom: -4.65,
      sun: { dir: [-0.35, 0.55, 1], color: '#ffeeda', power: 0.4 }, sky: { color: '#d9ece9', power: 0.55, reach: 8 },
      fade: { color: SOIL_BAND, at: (x, y) => { const e = Math.min(x, W - 1 - x, y, H - 1 - y); return e === 0 ? 1.1 : e === 1 ? 0.5 : 0.08; } },
    },
  };
}

const setups = () => room((w, f) => {
  for (const [x, a] of [[5, M.rack], [11, M.rackB], [17, M.rack], [23, M.rack]]) {
    w.box(x, f, 3, x + 4, f + 9, 5, M.steel); w.box(x + 1, f + 1, 5, x + 3, f + 8, 5, a);
    w.box(x + 2, f + 10, 4, x + 2, f + 12, 4, M.cable);
  }
  w.box(7, f + 12, 4, 25, f + 12, 4, M.cable);
  w.box(9, f, 9, 14, f + 1, 10, M.steel); w.box(10, f + 2, 9, 13, f + 4, 9, M.ink); w.box(10, f + 3, 9, 13, f + 4, 9, M.portal);
  person(w, 17, f, 9, M.red); w.box(23, f, 8, 25, f + 1, 9, M.copper); w.box(26, f, 9, 27, f, 10, M.patina);
});
const plugins = () => room((w, f) => {
  // Three cartridges sliding into a machine.
  w.box(5, f, 3, 28, f + 10, 4, M.steel); w.box(5, f + 11, 3, 28, f + 11, 5, M.copper);
  [[7, M.portal], [15, M.lamp], [23, M.portal]].forEach(([x, g], i) => {
    w.box(x - 1, f + 3, 4, x + 4, f + 8, 4, M.ink);
    const out = [5, 7, 4][i];
    w.box(x, f + 4, 4, x + 3, f + 7, out, i === 1 ? M.copper : M.patina);
    w.box(x + 1, f + 5, out, x + 2, f + 6, out, g);
    w.light(x + 2, f + 6, out + 2, i === 1 ? '#ffc27a' : '#6ff0da', 0.8, 9);
    w.box(x, f + 1, 5, x + 3, f + 1, 5, M.gold);
  });
  w.box(4, f, 9, 29, f, 10, M.steel); [[6, M.patina], [12, M.copper], [20, M.gold], [26, M.patina]].forEach(([x, c]) => w.box(x, f + 1, 9, x + 1, f + 2, 10, c));
  person(w, 17, f + 1, 9, M.teal);
}, '#ffd7a0');
const maps = () => room((w, f) => {
  w.box(6, f, 3, 27, f + 1, 10, M.beam); w.box(5, f + 2, 3, 28, f + 2, 10, M.planks);
  for (let x = 6; x < 28; x++) for (let z = 3; z < 11; z++) {
    const hill = Math.exp(-(((x - 12) / 4) ** 2) - ((z - 5) / 3) ** 2) * 6 + Math.exp(-(((x - 23) / 3) ** 2) - ((z - 5) / 3) ** 2) * 3;
    const h = Math.round(hill + noise(x / 3, z / 3, 4) * 1.6);
    if (h < 1) { w.set(x, f + 3, z, M.water); continue; }
    w.box(x, f + 3, z, x, f + 3 + h, z, (a, y) => (y === f + 3 + h ? (h > 5 ? M.white : M.turf) : h > 3 ? M.stone : M.soil));
  }
  w.box(21, f + 6, 5, 25, f + 9, 5, M.wall); w.box(20, f + 10, 4, 26, f + 10, 6, M.copper); w.box(21, f + 11, 5, 25, f + 11, 5, M.patina); w.box(23, f + 7, 5, 23, f + 8, 5, M.glass);
  tree(w, 17, f + 4, 6, 1, M.leafA); person(w, 29, f, 9, M.red);
});
const custom = () => room((w, f) => {
  // A half-built copper tower in its scaffold.
  w.box(10, f, 3, 22, f + 1, 8, M.base); w.box(12, f + 2, 4, 20, f + 9, 7, (x, y) => (y > f + 5 && hash(x, y, 2) < (y - f - 5) / 5 ? null : M.wall));
  w.box(15, f + 2, 7, 17, f + 5, 7, M.portal); w.light(16.5, f + 4, 10, '#6ff0da', 0.9, 10);
  for (const x of [8, 24]) w.box(x, f, 8, x, f + 11, 8, M.beam);
  w.box(8, f + 6, 8, 11, f + 6, 9, M.planks); w.box(21, f + 8, 8, 24, f + 8, 9, M.planks); w.box(8, f + 11, 8, 24, f + 11, 8, M.beam);
  w.box(18, f + 8, 8, 18, f + 10, 8, M.ink); w.box(17, f + 6, 8, 19, f + 7, 8, M.copper);
  person(w, 9, f + 7, 9, M.teal); person(w, 23, f + 9, 9, M.red);
  w.box(26, f, 6, 28, f + 1, 8, M.copper); w.box(27, f + 2, 7, 28, f + 2, 8, M.copper); w.box(4, f, 7, 6, f, 9, M.wall); w.box(4, f + 1, 8, 5, f + 1, 9, M.wall);
});

export const scenes = { hero, setups, plugins, maps, custom };
