// The pictures on the products and tools pages, one per pose: crates, claims, shops (plugins), survival, lobby, arena (server setups), converter (tools).
import * as T from 'three';
import { add, box, draw, flat, group, painted, scene, shade } from './studio.js';

const spots = (x, y, list) => { const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return list[Math.floor((n - Math.floor(n)) * list.length)]; };
const OAK = '#b8743f', DARK = '#6f4226', GRASS = '#6fbb45', COPPER = '#f08a55', CREAM = '#f3e2c4', PATINA = '#4fc4ac', GOLD = '#f2b83f';
const glow = (color, extra) => new T.MeshBasicMaterial({ color, ...extra });

// Block skins, one pixel per unit
const turf = (x, y) => spots(x, y, [GRASS, '#63ac3d', '#7cc850', GRASS, '#5ba23a']);
const soil = (f, x, y) => (f === 'top' ? turf(x, y) : y < 2 + ((x * 5) % 7 > 3) ? turf(x, y) : spots(x, y, ['#8a5a37', '#7a4d2e', '#99683f', '#8a5a37']));
const planks = (base) => (f, x, y) => (y % 4 === 3 ? shade(base, 0.72) : (x + (y >> 2) * 7) % 13 === 0 ? shade(base, 0.8) : base);
const logs = (base) => (f, x) => (x % 4 === 3 ? shade(base, 0.7) : base);
const bricks = (base) => (f, x, y) => (y % 4 === 3 || (x + ((y >> 2) % 2) * 4) % 8 === 7 ? shade(base, 0.74) : spots(x, y, [base, shade(base, 0.94), shade(base, 1.06)]));
const leaves = (x, y) => spots(x, y, ['#3f8f3a', '#4ba244', '#357d33', '#58b04e']);
const sand = (f, x, y) => (f === 'top' ? spots(x, y, ['#e8cf96', '#dfc489', '#eed8a4']) : bricks('#cda86c')(f, x, y));

const tree = (x, y, z, k = 1) => {
  const t = group(scene, x, y, z); t.scale.setScalar(k);
  painted(t, 3, 10, 3, logs(DARK), 0, 5, 0);
  painted(t, 13, 6, 13, (f, a, b) => leaves(a, b), 0, 11, 0);
  painted(t, 9, 5, 9, (f, a, b) => leaves(a + 3, b), 0, 16.5, 0);
};
const lantern = (x, y, z) => { box(scene, 1.4, 4, 1.4, flat(DARK), x, y + 2, z); box(scene, 2.6, 2.6, 2.6, glow('#ffc36b'), x, y + 5.2, z); box(scene, 3.2, 0.7, 3.2, flat('#2c3a40'), x, y + 6.8, z); };
/** A sword, chest key or other flat pixel item, drawn as rows of letters. */
const item = (parent, rows, inks, size, depth) => rows.forEach((row, y) => [...row].forEach((c, x) => {
  if (inks[c]) add(parent, new T.Mesh(new T.BoxGeometry(size, size, depth), flat(inks[c], { roughness: 0.35 })), (x - row.length / 2 + 0.5) * size, (rows.length / 2 - y - 0.5) * size, 0);
}));
/** A roof of steps, with its ridge along x. */
const roof = (parent, w, d, y, step, color) => { for (let i = 0; i * 2 * step < d; i++) painted(parent, w, step, d - i * 2 * step, planks(color), 0, y + step * (i + 0.5), 0); };

const scenes = {
  crates() {
    const chest = group(scene, 0, 0, -2);
    painted(chest, 32, 15, 21, planks(OAK), 0, 7.5, 0);
    for (const x of [-15.2, 15.2]) for (const z of [-9.7, 9.7]) painted(chest, 3, 16, 3, planks(DARK), x, 8, z);
    for (const y of [1, 14.6]) { box(chest, 33, 2, 1.6, flat(DARK), 0, y, 10.4); box(chest, 1.6, 2, 22, flat(DARK), 16, y, 0); }
    box(chest, 28, 0.6, 17, flat('#3a2114'), 0, 15.1, 0);
    // The prizes, heaped above the rim
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4, r = Math.sqrt(i / 46), coin = box(chest, 3.2, 1.1, 3.2, flat(i % 5 ? GOLD : '#ffd879', { metalness: 0.25, roughness: 0.35 }), Math.cos(a) * r * 12, 19 - r * 3.4 + (i % 3) * 0.5, Math.sin(a) * r * 7);
      coin.rotation.set(Math.sin(i * 3) * 0.5, i, Math.cos(i * 5) * 0.5);
    }
    for (const [x, y, z, c] of [[-7, 21.5, 3, '#6ff0dc'], [6, 22, 2, '#ff7d66'], [1, 22.5, -3, '#7be36c']]) { const gem = box(chest, 4.4, 4.4, 4.4, flat(c, { roughness: 0.2, emissive: c, emissiveIntensity: 0.25 }), x, y, z); gem.rotation.set(0.6, 0.5, 0.7); }
    const lid = group(chest, 0, 15.6, -10.5); lid.rotation.x = -1.15;
    painted(lid, 32, 6, 21, planks(OAK), 0, 3, 10.5);
    for (const x of [-15.2, 15.2]) painted(lid, 3, 7, 22, planks(DARK), x, 3.2, 10.5);
    box(chest, 5.4, 6.4, 1.6, flat(GOLD, { metalness: 0.3, roughness: 0.4 }), 0, 12, 11.4); box(chest, 1.6, 2.6, 0.6, flat('#3a2114'), 0, 11.6, 12.2);
    const key = group(scene, 14, 9.5, 21); key.rotation.set(0, 0.62, -0.5);
    item(key, ['.XXX.......', 'XY.YX......', 'X...XXXXXXX', 'XY.YXYYYXYX', '.XXX....X.X'], { X: GOLD, Y: '#c98a24' }, 1.9, 1.9);
  },
  claims() {
    painted(scene, 44, 7, 44, soil, 0, 3.5, 0);
    for (let i = 0; i <= 5; i++) for (const [x, z] of [[-20 + i * 8, -20], [-20, -20 + i * 8], [20, -20 + i * 8], [-20 + i * 8, 20]]) {
      if (z === 20 && (i === 2 || i === 3)) continue;
      painted(scene, 2.4, 8, 2.4, planks(OAK), x, 11, z);
    }
    for (const y of [9.6, 13]) {
      for (const x of [-20, 20]) box(scene, 1, 1.4, 40, flat(shade(OAK, 0.9)), x, y, 0);
      box(scene, 40, 1.4, 1, flat(shade(OAK, 0.9)), 0, y, -20);
      for (const x of [-16, 16]) box(scene, 8, 1.4, 1, flat(shade(OAK, 0.9)), x, y, 20);
    }
    for (const x of [-8, 8]) { painted(scene, 3, 11, 3, planks(DARK), x, 12.5, 20); box(scene, 2.4, 2.4, 2.4, glow('#ffc36b'), x, 19.2, 20); }
    painted(scene, 9, 0.6, 24, (f, x, y) => spots(x, y, ['#cfae74', '#bf9d63', '#d9bb84']), 0, 7.1, 10);
    // A small home and the owner's flag
    const home = group(scene, -5, 7, -6);
    painted(home, 18, 11, 14, planks('#d8b483'), 0, 5.5, 0);
    for (const x of [-9, 9]) for (const z of [-7, 7]) painted(home, 2.4, 11, 2.4, logs(DARK), x, 5.5, z);
    roof(home, 22, 18, 11, 2.4, '#b9523a');
    box(home, 5, 8, 0.8, flat(DARK), 3, 4, 7.2); box(home, 4.4, 4, 0.8, glow('#ffd98f'), -4.4, 6.4, 7.1); box(home, 0.8, 4, 5, glow('#ffd98f'), 9.1, 6.4, 0);
    box(scene, 1.6, 34, 1.6, flat(CREAM), 13, 24, -8);
    painted(scene, 15, 10, 1, (f, x, y) => (x > 4 && x < 10 && y > 1 && y < 8 && Math.abs(x - 7) + Math.abs(y - 4.5) < 3.6 ? CREAM : PATINA), 21, 35, -8);
    box(scene, 3, 3, 3, flat(GOLD), 13, 42, -8);
  },
  shops() {
    painted(scene, 46, 3, 42, bricks('#8fa3a4'), 0, 1.5, 4);
    painted(scene, 36, 11, 8, planks(OAK), 0, 8.5, 9); box(scene, 38, 1.6, 10, flat(DARK), 0, 14.4, 9);
    for (const x of [-17.5, 17.5]) for (const z of [-11, 11]) painted(scene, 2.6, z < 0 ? 36 : 28, 2.6, logs(DARK), x, z < 0 ? 21 : 17, z);
    painted(scene, 35, 22, 1.6, planks('#8d5a34'), 0, 14, -11);
    // Striped awning, stepping down to the front
    for (let s = 0; s < 6; s++) for (let i = 0; i < 8; i++) box(scene, 5.2, 1.6, 5.4, flat(i % 2 ? CREAM : COPPER), -18.2 + i * 5.2, 41 - s * 1.7, -13 + s * 5.2);
    for (let i = 0; i < 8; i++) box(scene, 5.2, i % 2 ? 4 : 5.4, 1.2, flat(i % 2 ? CREAM : COPPER), -18.2 + i * 5.2, i % 2 ? 30.6 : 29.9, 15.6);
    // Goods on the counter and shelf
    const goods = [[-14, '#ff7d66'], [-7.5, '#6ff0dc'], [6.5, '#7be36c'], [13.5, GOLD]];
    for (const [x, c] of goods) { painted(scene, 5.4, 3, 5.4, planks('#9a5a34'), x, 16.6, 9); for (const [a, b] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) box(scene, 2.1, 2.1, 2.1, flat(c, { roughness: 0.35 }), x + a, 18.8, 9 + b); }
    for (let i = 0; i < 4; i++) box(scene, 4.8, 1.2, 4.8, flat(GOLD, { metalness: 0.25, roughness: 0.35 }), 0, 15.8 + i * 1.3, 9).rotation.y = i * 0.3;
    // Price sign with a coin
    painted(scene, 13, 8, 1, planks(CREAM), 0, 8.4, 13.6); item(group(scene, 0, 8.4, 14.6), ['.XX.', 'XYYX', 'XYYX', '.XX.'], { X: '#c98a24', Y: GOLD }, 1.5, 1);
    for (const [x, y, z] of [[11, 6, 20.5], [18.5, 6, 20.5]]) painted(scene, 6, 6, 6, (f, a, b) => (a === 0 || b === 0 || a === 5 || b === 5 || a === b ? DARK : OAK), x, y, z);
  },
  converter() {
    // A belt that runs through the machine: a closed pack goes in, a finished sword comes out
    painted(scene, 86, 5, 17, (f, x, y) => (f === 'top' ? (x % 6 === 5 ? '#22343a' : '#31474e') : y === 2 && x % 6 === 2 ? GOLD : '#4c676d'), 0, 7.5, 0);
    for (const x of [-38, 38]) for (const z of [-6, 6]) painted(scene, 4, 5, 4, bricks('#425a5e'), x, 2.5, z);
    for (const z of [-8.6, 8.6]) box(scene, 86, 2, 1.4, flat(COPPER), 0, 10.4, z);
    const machine = group(scene, 0, 0, 0);
    painted(machine, 28, 5, 28, bricks('#425a5e'), 0, 2.5, 0);
    for (const z of [-11.5, 11.5]) painted(machine, 26, 30, 4, bricks('#5c7577'), 0, 20, z);
    painted(machine, 26, 10, 27, bricks('#5c7577'), 0, 31, 0);
    painted(machine, 30, 3, 31, planks(COPPER), 0, 37.5, 0);
    for (const x of [-13, 13]) for (const z of [-13, 13]) painted(machine, 3, 32, 3, planks(shade(COPPER, 0.86)), x, 20, z);
    box(machine, 20, 15, 19, flat('#0f2022'), 0, 18, 0);
    for (const x of [-10.2, 10.2]) box(machine, 0.6, 14, 18, glow('#7ff0dc'), x, 17.5, 0);
    // Window with the pack being taken apart
    box(machine, 16, 12, 1, flat('#0f2022'), 0, 22, 13.6); for (const [x, y, w, h] of [[0, 28.6, 18, 1.4], [0, 15.4, 18, 1.4], [-8.6, 22, 1.4, 13], [8.6, 22, 1.4, 13]]) box(machine, w, h, 1.6, flat(CREAM), x, y, 14);
    for (const [x, y, c] of [[-5, 19, COPPER], [-1.5, 22.5, PATINA], [2, 19.5, CREAM], [5, 24, GOLD], [-4.5, 25, PATINA], [1.5, 25.5, COPPER]]) box(machine, 2.4, 2.4, 0.8, glow(c), x, y, 14.2);
    for (const [x, c] of [[-7, '#7be36c'], [-2.5, GOLD], [2, '#ff7d66']]) box(machine, 2.4, 1.4, 2.4, glow(c), x, 39.6, 9);
    painted(machine, 6, 9, 6, bricks('#425a5e'), 6, 43, -5); painted(machine, 8, 2, 8, planks(COPPER), 6, 48, -5);
    // The pack
    const pack = group(scene, -31, 10, 1); pack.rotation.y = 0.18;
    painted(pack, 14, 12, 14, planks('#c58f55'), 0, 6, 0); painted(pack, 14.4, 12.4, 3, () => CREAM, 0, 6, 0);
    item(group(pack, 0, 6, 7.4), ['.XX.', 'XYYX', 'XYYX', '.XX.'], { X: '#c98a24', Y: GOLD }, 1.6, 0.8);
    // The sword
    const sword = group(scene, 29, 25, 0); sword.rotation.y = -0.1;
    item(sword, ['...........XXX', '..........XWYX', '.........XWYX.', '........XWYX..', '.......XWYX...', '......XWYX....', '.HH..XWYX.....', '.HHHXWYX......', '..HHHYX.......', '..DHHH........', '.DBDHHH.......', 'GBD..HH.......', 'GGD...........', 'GGG...........'], { X: '#28969c', W: '#c9fff6', Y: '#55e4d5', H: '#176a72', D: '#4a2f1c', B: '#8f5f38', G: '#1d7f86' }, 1.75, 1.9);
  },
  survival() {
    painted(scene, 54, 8, 54, soil, 0, 4, 0);
    painted(scene, 16, 0.6, 14, (f, x, y) => spots(x, y, ['#49b3d6', '#5bc4e4', '#3fa3c8']), 17, 8, 18);
    painted(scene, 7, 0.6, 26, (f, x, y) => spots(x, y, ['#cfae74', '#bf9d63', '#d9bb84']), -4, 8.1, 14);
    const home = group(scene, -5, 8, -7);
    painted(home, 28, 5, 20, bricks('#93a2a2'), 0, 2.5, 0); painted(home, 27, 11, 19, planks('#cf9c61'), 0, 10, 0);
    for (const x of [-13.5, 13.5]) for (const z of [-9.5, 9.5]) painted(home, 3, 16, 3, logs(DARK), x, 8, z);
    roof(home, 33, 26, 16, 2.6, '#3f6f78');
    box(home, 6, 11, 1, flat(DARK), 1, 5.5, 10); for (const x of [-8, 9]) { box(home, 5.4, 5.4, 1, glow('#ffd98f'), x, 9.6, 9.6); box(home, 0.8, 5.4, 1.4, flat(DARK), x, 9.6, 9.7); }
    for (const z of [-4.5, 4.5]) box(home, 1, 5, 5, glow('#ffd98f'), 13.6, 9.6, z);
    painted(home, 5, 14, 5, bricks('#93a2a2'), -8, 25, -5);
    tree(20, 8, -14); tree(-20, 8, 17, 0.72); lantern(4, 8, 20);
    // Crops
    painted(scene, 10, 0.8, 9, (f, x, y) => (y % 3 ? '#6b4227' : '#5a3520'), 20, 8.2, 3); for (let i = 0; i < 12; i++) box(scene, 1.3, 3.4, 1.3, flat(i % 3 ? '#e2bd4b' : '#a9c24a'), 16.4 + (i % 4) * 2.4, 10, 0.4 + Math.floor(i / 4) * 2.7);
  },
  lobby() {
    painted(scene, 56, 6, 56, bricks('#7f9798'), 0, 3, 0); painted(scene, 48, 1.6, 48, bricks('#b4c4c0'), 0, 6.6, 0);
    painted(scene, 8, 0.6, 46, bricks('#e0935f'), 0, 7.4, 0); painted(scene, 46, 0.6, 8, bricks('#e0935f'), 0, 7.4, 0);
    const gate = (x, z, turn, color) => {
      const g = group(scene, x, 7.4, z); g.rotation.y = turn;
      painted(g, 18, 2.4, 9, bricks('#5c7577'), 0, 1.2, 0);
      for (const s of [-7, 7]) painted(g, 4, 20, 4, bricks('#425a5e'), s, 12, 0);
      painted(g, 18, 4, 4, bricks('#425a5e'), 0, 24, 0); box(g, 4, 3, 4.6, flat(GOLD), 0, 27, 0);
      painted(g, 10, 20, 1, (f, a, b) => spots(a, b, [color, shade(color, 1.25), shade(color, 0.82)]), 0, 12.4, 0, 0).material.forEach((m) => { m.emissive = new T.Color(color); m.emissiveIntensity = 0.55; });
    };
    gate(0, -19, 0, '#4fc4ac'); gate(-19, 0, Math.PI / 2, '#f08a55');
    // A beacon in the middle
    painted(scene, 14, 2.6, 14, bricks('#5c7577'), 0, 8.6, 0); painted(scene, 9, 2.6, 9, bricks('#425a5e'), 0, 11, 0);
    box(scene, 6, 6, 6, flat('#bff7ea', { emissive: '#4fc4ac', emissiveIntensity: 0.7, roughness: 0.2 }), 0, 15.3, 0);
    tree(-19, 7.4, -19, 0.95);
    for (const [x, z] of [[20, 20], [-20, 20], [20, -20]]) { painted(scene, 8, 4, 8, (f, a, b) => (f === 'top' ? turf(a, b) : bricks('#5c7577')(f, a, b)), x, 9, z); if (x > 0 && z > 0) for (let i = 0; i < 5; i++) box(scene, 1.6, 3, 1.6, flat(i % 2 ? COPPER : CREAM), x - 2.4 + (i % 3) * 2.4, 12.4, z - 1.6 + (i % 2) * 3); else lantern(x, 11, z); }
  },
  arena() {
    painted(scene, 56, 6, 56, sand, 0, 3, 0);
    // Stands on the two far sides
    for (let s = 0; s < 3; s++) {
      painted(scene, 56 - s * 0.02, 5 + s * 5, 5, bricks(s % 2 ? '#a9b8b3' : '#90a3a0'), 0, 8.5 + s * 2.5, -15.5 - s * 5);
      painted(scene, 5, 5 + s * 5, 56 - s * 0.02, bricks(s % 2 ? '#a9b8b3' : '#90a3a0'), -15.5 - s * 5, 8.5 + s * 2.5, 0);
    }
    for (const [x, z, c] of [[-25, -25, COPPER], [25, -25, PATINA], [-25, 25, PATINA]]) {
      painted(scene, 7, 30, 7, bricks('#6f8686'), x, 21, z); for (const [a, b] of [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]]) painted(scene, 3, 3, 3, bricks('#6f8686'), x + a, 37.5, z + b);
      box(scene, 4.6, 14, 0.8, flat(c), x, 25, z + 4); box(scene, 0.8, 14, 4.6, flat(c), x + 4, 25, z);
    }
    painted(scene, 26, 1.4, 26, bricks('#d08a55'), 7, 6.4, 7); painted(scene, 20, 0.8, 20, sand, 7, 7.4, 7);
    const rows = ['.............XXX', '............XWYX', '...........XWYX.', '..........XWYX..', '.........XWYX...', '........XWYX....', '.......XWYX.....', '.HH...XWYX......', '.HHH.XWYX.......', '..HHHWYX........', '...HHHX.........', '..DBHHH.........', '.DBD.HHH........', 'GBD...HH........', 'GGD.............', 'GGG.............'];
    const blades = group(scene, 7, 23, 7); blades.rotation.y = Math.PI / 4;
    const one = group(blades, 0, 0, 1.1), two = group(blades, 0, 0, -1.1); one.rotation.y = Math.PI;
    item(one, rows, { X: '#28969c', W: '#c9fff6', Y: '#55e4d5', H: '#176a72', D: '#4a2f1c', B: '#8f5f38', G: '#1d7f86' }, 1.75, 1.7);
    item(two, rows, { X: '#b05a24', W: '#ffe3c2', Y: '#ff9d5c', H: '#8a3f18', D: '#4a2f1c', B: '#8f5f38', G: '#a3501f' }, 1.75, 1.7);
  },
};
// "crates" is the whole scene for the cards; "crates-close" is a wide, closer view for the product's own page.
const [pose, close] = new URLSearchParams(location.search).get('pose').split('-');
scenes[pose]();

const distance = 260;
const lens = (height, aspect) => new T.PerspectiveCamera((2 * Math.atan(height / 2 / distance) * 180) / Math.PI, aspect, 50, 600);
if (close) {
  // [height of the view, turn around the scene in degrees, tilt in degrees, middle of the view]
  const [height, turn, tilt, [x, y, z]] = {
    crates: [34, 22, 30, [2, 17, 0]], claims: [36, 26, 22, [0, 17, 0]], shops: [38, 20, 16, [0, 18, 6]],
    survival: [44, 24, 20, [0, 19, 0]], lobby: [40, 40, 20, [-2, 17, -2]], arena: [44, 32, 20, [0, 20, 0]],
  }[pose];
  const a = (turn * Math.PI) / 180, b = (tilt * Math.PI) / 180, camera = lens(height, 16 / 9);
  camera.position.set(x + distance * Math.sin(a) * Math.cos(b), y + distance * Math.sin(b), z + distance * Math.cos(a) * Math.cos(b)); camera.lookAt(x, y, z);
  draw({ width: 1600, height: 900, camera });
} else {
  // The whole scene fills the frame: [width of the view, height of its middle].
  const [view, middle] = { crates: [72, 17], claims: [76, 18], shops: [82, 18], survival: [86, 16], lobby: [88, 14], arena: [88, 17], converter: [94, 24] }[pose];
  const camera = lens(view * 0.9, 1 / 0.9);
  camera.position.set(distance * 0.6, middle + distance * 0.46, distance * 0.655); camera.lookAt(0, middle, 0);
  draw({ width: 1200, height: 1080, camera });
}
