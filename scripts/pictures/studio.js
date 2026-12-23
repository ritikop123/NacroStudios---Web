// What the picture scenes share: pixel textures, boxes and soft light.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

let seed = 7;
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const shade = (hex, k) => '#' + new T.Color(hex).multiplyScalar(k).getHexString();

/** A pixel texture. `paint(x, y)` returns a colour for each pixel; y counts from the top. */
export function pixels(w, h, paint, grain = 0.08) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { g.fillStyle = shade(paint(x, y), 1 - grain / 2 + rand() * grain); g.fillRect(x, y, 1, 1); }
  const t = new T.CanvasTexture(c);
  t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false; t.colorSpace = T.SRGBColorSpace;
  return t;
}
export const skinned = (map, extra) => new T.MeshStandardMaterial({ map, roughness: 0.85, ...extra });
export const flat = (color, extra) => new T.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
const FACES = ['right', 'left', 'top', 'bottom', 'front', 'back'];

export const scene = new T.Scene();
export function add(parent, mesh, x, y, z) { mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh; }
export const box = (parent, w, h, d, material, x, y, z, round = 0) => add(parent, new T.Mesh(round ? new RoundedBoxGeometry(w, h, d, 3, round) : new T.BoxGeometry(w, h, d), material), x, y, z);
/** A box painted with one pixel per unit. `paint(face, x, y)` returns a colour. */
export function painted(parent, w, h, d, paint, x, y, z, grain) {
  const size = { right: [d, h], left: [d, h], top: [w, d], bottom: [w, d], front: [w, h], back: [w, h] };
  return box(parent, w, h, d, FACES.map((face) => skinned(pixels(...size[face].map(Math.ceil), (a, b) => paint(face, a, b), grain))), x, y, z);
}
export const group = (parent, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };

// Light: many passes, each with one shadow-casting lamp from a different spot, averaged into soft light.
export function draw({ width: W, height: H, camera }) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.setClearColor(0, 0);
  document.body.append(renderer.domElement);
  const lamp = new T.DirectionalLight('#fff', 1); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048);
  Object.assign(lamp.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, near: 1, far: 220 }); lamp.shadow.bias = -0.0006; lamp.shadow.normalBias = 0.06;
  scene.add(lamp, new T.AmbientLight('#6d9298', 0.8));
  const PASSES = +(new URLSearchParams(location.search).get('passes') ?? 48), sum = new Float32Array(W * H * 4), one = new Uint8Array(W * H * 4), gl = renderer.getContext();
  for (let i = 0; i < PASSES; i++) {
    const sunny = i % 2 === 0, k = (i + 0.5) / PASSES, a = i * 2.39996;
    if (sunny) { lamp.color.set('#ffe2bd'); lamp.intensity = 5.6; lamp.position.set(-38 + Math.cos(a) * 9, 66 + Math.sin(a) * 9, 88 + Math.sin(a * 1.7) * 9); }
    else { const r = Math.sqrt(k) * 0.96; lamp.color.set('#a9dce0'); lamp.intensity = 3.8; lamp.position.set(Math.cos(a) * r * 100, Math.sqrt(1 - r * r) * 100, Math.sin(a) * r * 100 + 25); }
    const dx = ((i * 0.7549) % 1) - 0.5, dy = ((i * 0.5698) % 1) - 0.5;
    camera.setViewOffset(W, H, dx, dy, W, H);
    renderer.render(scene, camera);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, one);
    for (let p = 0; p < sum.length; p++) sum[p] += p % 4 === 3 ? one[p] : (one[p] / 255) ** 2.2;
  }
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const g = out.getContext('2d'), image = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = ((H - 1 - y) * W + x) * 4, q = (y * W + x) * 4, alpha = sum[p + 3] / PASSES / 255;
    for (let c = 0; c < 3; c++) image.data[q + c] = alpha ? 255 * Math.min(1, sum[p + c] / PASSES / alpha ** 2.2) ** (1 / 2.2) : 0;
    image.data[q + 3] = alpha * 255;
  }
  g.putImageData(image, 0, 0);
  window.picture = out.toDataURL('image/png');
}
