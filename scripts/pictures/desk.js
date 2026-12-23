// The Server setups picture: a builder at a desk, showing the block world on the monitor.
import * as T from 'three';
import { box, draw, flat, group, painted, pixels, scene, shade, skinned } from './studio.js';

// Desk
const plank = (w, h, base) => skinned(pixels(w, h, (x, y) => (y % 4 === 3 ? shade(base, 0.72) : (x + (y >> 2) * 11) % 19 === 0 ? shade(base, 0.8) : base), 0.16));
const oak = '#b8743f', dark = '#7d4a2a';
const side = plank(48, 2, oak), top = plank(48, 18, oak);
box(scene, 46, 1.8, 18, [side, side, top, side, side, side], 0, -0.9, 0);
for (const [x, z] of [[21, 7], [21, -7]]) box(scene, 2, 14, 2, plank(2, 14, dark), x, -8.8, z);
// Drawers
box(scene, 11, 14, 15, plank(11, 14, dark), -16, -8.8, 0);
for (const y of [-4.5, -9, -13.4]) { box(scene, 9.4, 3.8, 0.7, plank(10, 4, oak), -16, y, 7.7); box(scene, 2.6, 0.7, 0.8, flat('#e9b34e', { metalness: 0.4, roughness: 0.4 }), -16, y, 8.3); }
// The server itself, under the desk
const rack = group(scene, -3.6, -9.8, 0.5);
box(rack, 9, 12, 12, flat('#26363b'), 0, 0, 0, 0.4);
for (let i = 0; i < 4; i++) {
  box(rack, 7.6, 2.1, 0.6, flat('#3d5158'), 0, 4.1 - i * 2.7, 6);
  for (let k = 0; k < 4; k++) box(rack, 0.6, 0.6, 0.3, new T.MeshBasicMaterial({ color: (i + k * 2) % 5 === 0 ? '#ff9a4d' : '#5ff0cf' }), -3 + k * 1.1, 4.1 - i * 2.7, 6.4);
  box(rack, 2.2, 0.5, 0.3, flat('#16242a'), 2.2, 4.1 - i * 2.7, 6.3);
}

// Monitor, showing a small block world
const monitor = group(scene, -12, 0, 0.5); monitor.rotation.y = 0.2; monitor.scale.setScalar(0.92);
box(monitor, 9, 0.7, 5.6, flat('#2c3a40'), 0, 0.35, -0.6, 0.25);
box(monitor, 2.4, 4, 1.4, flat('#35464d'), 0, 2.2, -1.6);
box(monitor, 22, 14.4, 1.6, flat('#2a383e'), 0, 10.4, 0, 0.5);
const SW = 80, SH = 50;
const ground = (x) => (x < 14 ? 33 : x < 27 ? 35 : x < 41 ? 38 : x < 60 ? 34 : 31);
const trees = [[12, 33, 9], [35, 38, 7], [66, 31, 10]];
const screen = pixels(SW, SH, (x, y) => {
  for (const [tx, ty, r] of trees) {
    const dx = Math.abs(x - tx), up = ty - y;
    if (up > r - 1 && up <= r + 10 && dx <= (up > r + 6 ? r - 4 : r)) return (x * 7 + y * 13) % 11 < 3 ? '#3f8f3c' : up < r + 2 ? '#2f7434' : '#54ab47';
    if (dx <= 1 && up > 0 && up <= r) return dx ? '#7a4e2c' : '#8f5f38';
  }
  const g = ground(x);
  if (x >= 27 && x < 41 && y >= g + 1) return y === g + 1 ? '#7fd3f2' : y < 46 ? '#3a97dd' : '#2b7cc0';
  if (y >= g) return y < g + 3 ? '#74c04d' : y < g + 9 ? ((x + y * 3) % 7 ? '#8a5a37' : '#7a4d2e') : (x * 5 + y * 3) % 13 < 3 ? '#6b7478' : '#838d91';
  const cloud = (cx, cy, w) => (y >= cy && y < cy + 3 && Math.abs(x - cx) < w) || (y >= cy - 2 && y < cy && Math.abs(x - cx + 1) < w - 4);
  if (cloud(26, 9, 9) || cloud(50, 6, 7)) return '#ffffff';
  if (x > 68 && x < 75 && y > 3 && y < 10) return '#ffe07a';
  return y < 14 ? '#69bdf2' : y < 26 ? '#86cdf6' : '#a8def9';
}, 0.05);
const view = new T.Mesh(new T.PlaneGeometry(20.2, 12.6), new T.MeshBasicMaterial({ map: screen })); view.position.set(0, 10.4, 0.83); monitor.add(view);
box(monitor, 0.8, 0.3, 0.2, new T.MeshBasicMaterial({ color: '#5ff0cf' }), 9.4, 3.65, 0.8);

// Keyboard and mouse
const board = group(scene, -4.5, 0, 6.6); board.rotation.y = 0.12;
box(board, 12, 0.7, 3.8, flat('#33444b'), 0, 0.35, 0, 0.2);
for (let r = 0; r < 3; r++) for (let k = 0; k < 11; k++) box(board, 0.8, 0.4, 0.85, flat((r * 5 + k) % 9 === 0 ? '#f08b52' : '#d5dfdd'), -5.2 + k * 1.04, 0.85, -1.15 + r * 1.12);
box(scene, 2, 1.1, 3, flat('#d5dfdd'), 14.4, 0.55, 7.7, 0.4);
// Mug
box(scene, 2.4, 2.8, 2.4, flat('#f08b52'), 3.6, 1.4, 1.5, 0.2); box(scene, 1.8, 0.1, 1.8, flat('#3a2417'), 3.6, 2.82, 1.5); box(scene, 1, 1.6, 0.6, flat('#f08b52'), 5.2, 1.4, 1.5);

// Chair
const chair = group(scene, 14, 0, -8.6); chair.rotation.y = -0.12;
box(chair, 13, 14, 2, plank(13, 14, '#9a5a34'), 0, 3.5, -5, 0.3);
box(chair, 12, 2, 11, plank(12, 11, '#9a5a34'), 0, -8, 0);
for (const [x, z] of [[-5, -4], [5, -4], [-5, 4], [5, 4]]) box(chair, 1.6, 7, 1.6, plank(2, 7, dark), x, -12.4, z);

// The builder
const HAIR = '#4b2f1c', SKIN = '#d99a73', SHIRT = '#12a89f', JEANS = '#4347a8';
const FRONT = ['HHHHHHHH', 'HHHHHHHH', 'HSSSSSSH', 'SSSSSSSS', 'SWBSSBWS', 'SSSNNSSS', 'SDDMMDDS', 'SDDDDDDS'];
const INK = { H: HAIR, S: SKIN, W: '#ffffff', B: '#4a3aa0', N: '#b3714d', D: '#6d4228', M: '#a8503d' };
const man = group(scene, 14, -5.4, -7); man.rotation.y = -0.14;
painted(man, 8, 12, 4, (f, x, y) => (f === 'front' && y < 2 && x > 2 && x < 5 + (y === 0) ? SKIN : y > 10 ? JEANS : (x * 3 + y * 5) % 11 === 0 ? shade(SHIRT, 0.88) : SHIRT), 0, 6, 0);
const head = group(man, 0, 12, 0); head.rotation.set(0.05, -0.3, 0.04);
painted(head, 8, 8, 8, (f, x, y) => {
  if (f === 'front') return INK[FRONT[y][x]];
  if (f === 'top' || f === 'back') return HAIR;
  if (f === 'bottom') return shade(SKIN, 0.8);
  const forward = f === 'left' ? x : 7 - x; // how far from the back of the head
  return y < 3 || (y < 5 && forward < 5) || (y < 6 && forward < 3) ? HAIR : SKIN;
}, 0, 4, 0);
const sleeve = (f, x, y) => (y < 5 && f !== 'bottom' ? (y === 4 ? shade(SHIRT, 0.8) : SHIRT) : SKIN);
const point = group(man, -4.4, 10.4, 0.6); point.rotation.set(-0.5, 0, -2.08);
painted(point, 4, 12, 4, sleeve, 0, -4.6, 0);
box(point, 1.3, 2.6, 1.3, flat(SKIN), 0.9, -11.6, 0.8);
const rest = group(man, 5.7, 10, 0); rest.rotation.set(-1.2, 0, -0.3);
painted(rest, 4, 14, 4, sleeve, 0, -5.4, 0);
for (const x of [-2.1, 2.1]) { painted(man, 4, 4, 11, () => JEANS, x, -1, 5); painted(man, 4, 9, 4, (f, a, b) => (b > 6 ? '#59636a' : JEANS), x, -6.4, 9); }

const glow = new T.PointLight('#8fd8ff', 42, 40, 1.4); glow.position.set(-6, 10, 9); scene.add(glow);
const camera = new T.PerspectiveCamera(24, 1600 / 1500, 10, 400);
camera.position.set(22, 27, 118); camera.lookAt(0.3, 1.6, 0);
draw({ width: 1600, height: 1500, camera });
