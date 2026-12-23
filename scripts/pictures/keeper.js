// The login and register picture: the keeper of the client area beside an open chest.
// ?pose= is wave, point (at the form), hide (hands over the eyes), peek (one hand lowered) or cheer. Every pose shares one frame, so they swap in place.
import * as T from 'three';
import { box, draw, flat, group, painted, pixels, scene, shade, skinned } from './studio.js';

const pose = new URLSearchParams(location.search).get('pose') || 'wave';

const HAIR = '#23363a', SKIN = '#c98d68', HOODIE = '#e97f49', CREAM = '#f3e2c4', TROUSERS = '#c9b184', BOOT = '#3a2a24';
const INK = { H: HAIR, h: '#31494d', S: SKIN, W: '#ffffff', P: '#1f7f72', N: '#b07552', M: '#8d4b38', C: '#d9785a' };
const FACE = ['HHHhHHHH', 'HhHHHHhH', 'HHHHHSSH', 'HSSSSSSH', 'SPWSSPWS', 'CSSNNSSC', 'SSMWWMSS', 'SSSMMSSS'];

const man = group(scene, 5, 0, 0); man.rotation.y = -0.3;
for (const x of [-2.05, 2.05]) painted(man, 4, 12, 4, (f, a, b) => (b > 8 ? (b === 9 ? shade(BOOT, 1.5) : BOOT) : (a * 5 + b * 3) % 9 === 0 ? shade(TROUSERS, 0.86) : TROUSERS), x, 6, x > 0 ? 0.7 : -0.5);
painted(man, 8.1, 12, 4.4, (f, x, y) => {
  if (f === 'front' && y > 6 && y < 10 && x > 1 && x < 7) return shade(HOODIE, y === 7 ? 0.68 : 0.86); // pocket
  if (f === 'front' && y < 4 && (x === 3 || x === 5)) return CREAM; // drawstrings
  return y > 10 ? shade(HOODIE, 0.78) : (x * 3 + y * 5) % 11 === 0 ? shade(HOODIE, 0.9) : HOODIE;
}, 0, 18, 0);
// The hood, resting on the shoulders
box(man, 9.4, 2.4, 3.4, flat(shade(HOODIE, 0.82)), 0, 23.6, -2.6, 0.5);

const head = group(man, 0, 24, 0);
head.rotation.set(...{ wave: [-0.04, -0.16, 0.07], point: [0.04, -0.42, 0], hide: [0.1, 0.02, 0], peek: [0.1, 0.02, 0.12], cheer: [-0.14, 0, -0.05] }[pose]);
painted(head, 8, 8, 8, (f, x, y) => {
  if (f === 'front') return INK[FACE[y][x]];
  if (f === 'top' || f === 'back') return (x * 3 + y * 5) % 7 === 0 ? INK.h : HAIR;
  if (f === 'bottom') return shade(SKIN, 0.8);
  const forward = f === 'left' ? x : 7 - x;
  return y < 3 || (y < 6 && forward < 5) || (y < 7 && forward < 3) ? ((x + y * 3) % 7 === 0 ? INK.h : HAIR) : SKIN;
}, 0, 4, 0);
// Loose tufts, so the head is not a plain cube
for (const [x, y, z, w] of [[-2.4, 8.3, 1.6, 3], [1.4, 8.5, 0.4, 4], [-0.6, 8.2, -2.4, 4]]) box(head, w, 1.2, 3, flat(HAIR, { roughness: 0.9 }), x, y, z);

// Arms point from the shoulder towards a target in the body's own space.
const sleeve = (f, x, y) => (f === 'bottom' || y > 9 ? SKIN : y === 9 ? shade(HOODIE, 0.74) : (x * 3 + y * 5) % 11 === 0 ? shade(HOODIE, 0.9) : HOODIE);
function arm(side, target, twist = 0) {
  const shoulder = new T.Vector3(side * 5.9, 22, 0);
  const joint = group(man, ...shoulder);
  joint.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), new T.Vector3(...target).sub(shoulder).normalize());
  joint.rotateY(twist);
  painted(joint, 3.9, 12, 3.9, sleeve, 0, -4.2, 0);
}
const covering = (side) => arm(side, [side * 1.9, 28.3, 7.6], side * -0.35);
if (pose === 'wave') { arm(-1, [-14, 34, 3]); arm(1, [8.4, 10, 1.5]); }
if (pose === 'point') { arm(-1, [-16, 23, 7]); arm(1, [8.4, 10, 1.5]); }
if (pose === 'cheer') { arm(-1, [-13, 35, 2]); arm(1, [10.6, 35, 2]); }
if (pose === 'hide') { covering(-1); covering(1); }
if (pose === 'peek') { arm(-1, [-1.6, 23.6, 8]); covering(1); }

// The chest: what the customer bought is inside.
const oak = '#b8743f', band = '#4a3a33';
const wood = (f, x, y) => (y % 4 === 3 ? shade(oak, 0.74) : (x + (y >> 2) * 5) % 9 === 0 ? shade(oak, 0.86) : oak);
const chest = group(scene, -10.5, 0, 3); chest.rotation.y = 0.24;
const [W, H, D] = [15, 8.4, 11];
painted(chest, W, H, 1, wood, 0, H / 2, D / 2 - 0.5); painted(chest, W, H, 1, wood, 0, H / 2, -D / 2 + 0.5);
for (const s of [-1, 1]) {
  painted(chest, 1, H, D - 2, wood, s * (W / 2 - 0.5), H / 2, 0);
  for (const z of [-1, 1]) box(chest, 1.5, H + 0.2, 1.5, flat(band, { metalness: 0.3 }), s * (W / 2 - 0.5), H / 2, z * (D / 2 - 0.5));
}
box(chest, W - 1, 0.6, D - 1, flat('#5b3a22'), 0, 0.3, 0);
const lid = group(chest, 0, H, -D / 2); lid.rotation.x = -1.12;
painted(lid, W, 4, D, wood, 0, 2, D / 2);
for (const s of [-1, 1]) box(lid, 1.5, 4.2, D + 0.2, flat(band, { metalness: 0.3 }), s * (W / 2 - 0.5), 2, D / 2);
box(lid, 2.4, 3, 0.9, flat('#f2c35c', { metalness: 0.4, roughness: 0.35 }), 0, 0.4, D + 0.3, 0.2);
// Inside: a small server, a book and a licence key
const rack = group(chest, -3.4, 7.4, 0); rack.rotation.set(0, 0.2, 0.08);
box(rack, 5.4, 9, 5, flat('#33474e'), 0, 0, 0, 0.35);
for (let i = 0; i < 3; i++) { box(rack, 4.4, 1.7, 0.4, flat('#465d65'), 0, 3 - i * 2.2, 2.5); for (let k = 0; k < 3; k++) box(rack, 0.6, 0.6, 0.3, new T.MeshBasicMaterial({ color: (i + k) % 3 ? '#5ff0cf' : '#ff9a4d' }), -1.4 + k, 3 - i * 2.2, 2.8); }
const book = group(chest, 1.6, 7.8, -1.2); book.rotation.set(-0.12, -0.15, -0.16);
box(book, 4.6, 6.4, 1.8, flat('#1f7f72'), 0, 0, 0, 0.2); box(book, 4.2, 6, 1.3, flat(CREAM), 0.4, 0.12, 0); box(book, 1.7, 1.7, 0.2, flat('#f2c35c'), 0, 0.6, 0.95);
const key = group(chest, 4.8, 9, 1.6); key.rotation.set(0, -0.2, -0.35);
const gold = skinned(pixels(4, 4, (x, y) => ((x + y) % 3 ? '#f2c35c' : '#e0a63e')), { metalness: 0.25, roughness: 0.45 });
for (const [x, y] of [[-1, 2], [0, 3], [1, 2], [-1, 1], [1, 1], [0, 0], [0, -1], [0, -2], [0, -3], [1, -3], [1, -1.6]]) box(key, 1.02, 1.02, 1, gold, x, y, 0);
const glow = new T.PointLight('#7ff5dc', 90, 24, 1.5); glow.position.set(0, 6, 1); chest.add(glow);

const camera = new T.PerspectiveCamera(22, 1400 / 1500, 10, 400);
camera.position.set(-14, 27, 118); camera.lookAt(-3.6, 17.2, 0);
draw({ width: 1400, height: 1500, camera });
