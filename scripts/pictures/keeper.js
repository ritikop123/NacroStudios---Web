// The login and register picture: the keeper of the client area beside a chest.
// ?pose= is wave, point (at the form), hide (hands over the eyes), peek (one hand lowered) or cheer. Every pose shares one frame, so they swap in place.
import * as T from 'three';
import { box, draw, flat, group, painted, scene, shade } from './studio.js';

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

// The chest, closed: planks in a dark frame, a lid that sits slightly proud, and a gold lock.
const OAK = '#c07f42', FRAME = '#5d3a22', GOLD = '#f2c35c';
const [W, H, D, LID] = [16, 8, 13, 5];
const boards = (w, h) => (f, x, y) => {
  if (x === 0 || y === 0 || x === w - 1 || y === h - 1) return FRAME;
  const row = f === 'top' ? Math.floor(y / 4) : Math.floor(y / 3);
  if (f === 'top' ? y % 4 === 3 : y % 3 === 0) return shade(OAK, 0.8);
  return shade(OAK, [1, 0.93, 1.06][(row + Math.floor((x + row * 5) / 7)) % 3]);
};
const crate = (parent, w, h, d, y, grow = 0) => {
  const mesh = painted(parent, w, h, d, (f, a, b) => boards(f === 'left' || f === 'right' ? d : w, f === 'top' || f === 'bottom' ? d : h)(f, a, b), 0, y, 0, 0.1);
  mesh.scale.set(1 + grow / w, 1, 1 + grow / d);
};
const chest = group(scene, -11, 0, 3); chest.rotation.y = 0.3;
crate(chest, W, H, D, H / 2);
box(chest, W - 0.5, 0.5, D - 0.5, flat('#2a1a10'), 0, H + 0.2, 0); // the gap under the lid
crate(chest, W, LID, D, H + 0.4 + LID / 2, 0.5);
box(chest, 3, 4.6, 1.3, flat(GOLD, { metalness: 0.2, roughness: 0.45 }), 0, H + 0.1, D / 2 + 0.6);
box(chest, 0.9, 1.5, 0.2, flat('#4a2f14'), 0, H - 0.6, D / 2 + 1.3);

const camera = new T.PerspectiveCamera(22, 1400 / 1500, 10, 400);
camera.position.set(-14, 27, 118); camera.lookAt(-3.6, 17.2, 0);
draw({ width: 1400, height: 1500, camera });
