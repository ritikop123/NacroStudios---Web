// The Optimizations picture: a monitor, a stack of servers, a diamond sword and a grass block.
import * as T from 'three';
import { add, box, draw, flat, group, pixels, scene, skinned } from './studio.js';

const GRASS = '#6fbb45', DIRT = '#8a5a37';
const spots = (x, y, list) => { const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return list[Math.floor((n - Math.floor(n)) * list.length)]; };
const turf = (x, y) => spots(x, y, [GRASS, '#63ac3d', '#7cc850', GRASS, '#589c37']);
const soil = (x, y) => spots(x, y, [DIRT, '#7a4d2e', DIRT, '#99683f', '#6e4529', DIRT]);
const edge = (x) => 3 + ((x * 5) % 7 > 3) + ((x * 3) % 5 === 0);

// Grass block
const sod = skinned(pixels(16, 16, (x, y) => (y < edge(x) ? turf(x, y) : soil(x, y))));
const lawn = skinned(pixels(16, 16, turf));
box(scene, 11, 11, 11, [sod, sod, lawn, sod, sod, sod], 14, 5.5, 11.5);

// Monitor
const steel = flat('#2c3a40'), monitor = group(scene, -5.5, 0, 0.5); monitor.rotation.y = 0.56; monitor.scale.setScalar(0.9);
box(monitor, 14, 1, 9, steel, 0, 0.5, 0, 0.3);
box(monitor, 4, 6, 1.6, flat('#35464d'), 0, 3.6, -1.4);
box(monitor, 35, 24, 2, steel, 0, 17, 0, 0.6);
const image = document.createElement('canvas'); image.width = 1280; image.height = 840;
const g = image.getContext('2d');
// A chart of server speed: ticks per second climb and settle at 20, the most a server runs at.
const TPS = [3, 4, 3.2, 5, 4.2, 6.2, 5.6, 8, 7.4, 10, 11.4, 11, 13.6, 15.4, 15, 17.4, 18.8, 19.6, 20, 20, 20];
const LEFT = 170, RIGHT = 1220, BASE = 770, TOP = 110, px = (n) => LEFT + (n / (TPS.length - 1)) * (RIGHT - LEFT), py = (v) => BASE - (v / 20) * (BASE - TOP);
g.fillStyle = '#0f2329'; g.fillRect(0, 0, 1280, 840);
g.textBaseline = 'middle'; g.fillStyle = '#f2f6f4'; g.font = '700 110px "DejaVu Sans Mono", monospace'; g.fillText('TPS', 215, 215);
g.fillStyle = '#5ff0cf'; g.font = '700 150px "DejaVu Sans Mono", monospace'; g.fillText('20.0', 205, 355); g.textAlign = 'right';
g.font = '700 66px "DejaVu Sans Mono", monospace';
for (const v of [0, 10, 20]) { g.fillStyle = '#9db5b8'; g.fillText(v, LEFT - 30, py(v)); g.fillStyle = '#2c4a52'; g.fillRect(LEFT, py(v) - 3, RIGHT - LEFT, 6); }
const line = new Path2D(); TPS.forEach((v, n) => line.lineTo(px(n), py(v)));
const area = new Path2D(line); area.lineTo(RIGHT, BASE); area.lineTo(LEFT, BASE); area.closePath();
const wash = g.createLinearGradient(0, TOP, 0, BASE); wash.addColorStop(0, '#5ff0cfa6'); wash.addColorStop(1, '#5ff0cf14');
g.fillStyle = wash; g.fill(area);
const climb = g.createLinearGradient(LEFT, 0, RIGHT, 0); climb.addColorStop(0, '#ff9a4d'); climb.addColorStop(0.7, '#5ff0cf');
g.strokeStyle = climb; g.lineWidth = 24; g.lineJoin = 'round'; g.stroke(line);
g.fillStyle = '#ffffff'; g.beginPath(); g.arc(RIGHT, TOP, 24, 0, 7); g.fill();
const map = new T.CanvasTexture(image); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 16;
const view = new T.Mesh(new T.PlaneGeometry(33, 21.6), new T.MeshBasicMaterial({ map })); view.position.set(0, 17.2, 1.04); monitor.add(view);
box(monitor, 1.4, 0.4, 0.2, new T.MeshBasicMaterial({ color: '#5ff0cf' }), 15, 5.7, 1);

// Servers
const stack = group(scene, 20, 0, -15.5), shell = flat('#b9c9cd', { roughness: 0.45 }), face = flat('#50646b');
const lit = ['#5ff0cf', '#5ff0cf', '#ff9a4d'].map((color) => new T.MeshBasicMaterial({ color }));
for (let i = 0; i < 7; i++) {
  const unit = group(stack, 0, 2.4 + i * 4.9, 0);
  box(unit, 19, 3.9, 19, shell, 0, 0, 0, 0.45);
  box(unit, 17.4, 0.9, 17.4, flat('#2b3a40'), 0, 2.2, 0);
  for (const turn of [0, Math.PI / 2]) {
    const front = group(unit, 0, 0, 0); front.rotation.y = turn;
    box(front, 16.6, 2.3, 0.5, face, 0, 0, 9.4);
    for (let k = 0; k < 4; k++) box(front, 0.9, 0.9, 0.3, lit[(i * 2 + k + (turn ? 1 : 0)) % 7 === 0 ? 2 : 0], -7 + k * 1.5, 0, 9.7);
    for (let k = 0; k < 5; k++) box(front, 0.6, 1.5, 0.3, flat('#27353b'), 0.4 + k * 1.1, 0, 9.65);
    box(front, 1.5, 1.5, 0.3, lit[(i + (turn ? 2 : 0)) % 3], 7, 0, 9.7);
  }
}
// A bolt on top, for speed
const BOLT = ['....XX', '...XX.', '..XX..', '.XXXXX', 'XXXXX.', '..XX..', '.XX...', 'XX....'];
box(stack, 13.5, 0.7, 13.5, flat('#1c3036'), 0, 34.4, 0, 0.3);
const bolt = group(stack, 0, 34.9, 0); bolt.rotation.y = Math.PI / 4;
BOLT.forEach((row, z) => [...row].forEach((c, x) => c === 'X' && box(bolt, 1.12, 0.6, 1.72, new T.MeshBasicMaterial({ color: '#ffad5c' }), (x - 2.5) * 1.1, 0, (z - 3.5) * 1.7)));

// Diamond sword, leaning on the grass block
const sword = group(scene, 6.4, 9.6, 23); sword.rotation.set(-0.12, Math.PI / 4, 0.02, 'YXZ');
const cut = new T.BoxGeometry(1.25, 1.25, 1.5);
for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
  const across = x - y, along = x + y, wide = Math.abs(across);
  let color;
  if (along >= 12 && wide <= 2 && x < 16 && y < 16) color = wide === 2 || along >= 29 ? '#28969c' : across === 0 ? '#d6fff8' : across === 1 ? '#45dccf' : '#7cf5e6';
  else if (along >= 8 && along <= 10 && wide <= 6) color = along === 9 || wide >= 5 ? '#176a72' : '#2fb5ae';
  else if (along < 8 && along > 2 && wide <= 1) color = wide ? '#4a2f1c' : '#8f5f38';
  else if (along <= 2 && wide <= 2) color = '#1d7f86';
  if (color) add(sword, new T.Mesh(cut, flat(color, { roughness: 0.35 })), (x - 7.5) * 1.25, (y - 7.5) * 1.25, 0);
}

const camera = new T.PerspectiveCamera(15, 1600 / 1450, 50, 600);
camera.position.set(4.3 + 150, 13 + 118, -3.3 + 150); camera.lookAt(4.3, 13, -3.3);
draw({ width: 1600, height: 1450, camera });
