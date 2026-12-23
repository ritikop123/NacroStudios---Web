// Usage: npm run world
// Turns each island into a list of visible block faces with light baked in, and
// writes gzipped files to public/world. Layout: src/components/world/shader.ts.
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import * as islands from './islands.mjs';
import { hash } from './voxels.mjs';

const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const CORNERS = [[0.08, 0.08], [0.92, 0.08], [0.08, 0.92], [0.92, 0.92]];
const unit = (v) => { const l = Math.hypot(...v); return v.map((n) => n / l); };
const SUN = unit([-0.7, 0.62, 0.75]);
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
const SKY = Array.from({ length: 20 }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / 20), a = i * 2.399963;
  return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)];
});

function bake(world) {
  const { w, h, d } = world, faces = [];
  let low = h, high = 0;
  for (let i = 0; i < world.cells.length; i++) if (world.built[i]) { const y = Math.floor(i / w) % h; low = Math.min(low, y); high = Math.max(high, y); }

  for (let z = 0; z < d; z++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const id = world.get(x, y, z);
    if (!id) continue;
    const built = world.built[world.index(x, y, z)], mat = world.mats[id];
    const order = built ? 1 + Math.floor(254 * Math.min(1, ((y - low) / (high - low)) * 0.8 + hash(x, y, z, 7) * 0.2)) : 0;
    DIRS.forEach((n, dir) => {
      const nx = x + n[0], ny = y + n[1], nz = z + n[2];
      // Ground under a building stays visible until the building lands on it.
      const covered = world.get(nx, ny, nz) && !(!built && world.built[world.index(nx, ny, nz)]);
      if (covered) return;
      const axis = dir >> 1, sun = [], ao = [], lamp = [0, 0, 0];
      const ndl = n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2];
      for (const [u, v] of CORNERS) {
        const f = n[axis] > 0 ? 1.002 : -0.002;
        const p = axis === 0 ? [x + f, y + v, z + u] : axis === 1 ? [x + u, y + f, z + v] : [x + u, y + v, z + f];
        sun.push(ndl > 0 && world.trace(...p, ...SUN, 100) === Infinity ? ndl : 0);
        let open = 0;
        for (const [a, b, c] of SKY) {
          const dirv = [0, 0, 0];
          dirv[axis] = c * n[axis]; dirv[(axis + 1) % 3] = a; dirv[(axis + 2) % 3] = b;
          const t = world.trace(...p, ...dirv, 9);
          open += (t === Infinity ? 1 : 0.3 * (t / 9)) * (0.65 + 0.35 * dirv[1]);
        }
        ao.push(open / SKY.length);
      }
      const p = [x + 0.5 + n[0] * 0.51, y + 0.5 + n[1] * 0.51, z + 0.5 + n[2] * 0.51];
      for (const l of world.lights) {
        const v = [l.x - p[0], l.y - p[1], l.z - p[2]], dist = Math.hypot(...v);
        if (dist > l.reach) continue;
        const lit = (v[0] * n[0] + v[1] * n[1] + v[2] * n[2]) / dist;
        if (lit <= 0 || world.trace(...p, v[0] / dist, v[1] / dist, v[2] / dist, dist - 1.2) !== Infinity) continue;
        const k = (l.power * lit * (1 - dist / l.reach) ** 2 * 2.2) / (1 + dist * dist * 0.06);
        rgb(l.color).forEach((c, i) => { lamp[i] += (c / 255) ** 2.2 * k * 0.5; });
      }
      const color = rgb(mat.kind === 5 && dir === 2 ? mat.hex2 : mat.hex), tone = 0.93 + 0.14 * hash(x, y, z, 1);
      faces.push(x, y, z, dir, ...color.map((c) => Math.min(255, Math.round(c * tone))), mat.kind === 5 && (dir === 2 || dir === 3) ? 0 : mat.kind,
        ...sun.map(byte), ...ao.map(byte), ...lamp.map(byte), order);
    });
  }
  return Buffer.from(faces);
}

for (const [name, make] of Object.entries(islands)) {
  const data = bake(make()), zipped = gzipSync(data, { level: 9 });
  writeFileSync(new URL(`../../public/world/${name}.bin`, import.meta.url), zipped);
  console.log(`${name}: ${data.length / 20} faces, ${Math.round(zipped.length / 1024)} KB`);
}
