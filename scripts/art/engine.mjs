// A small voxel ray tracer. It draws the block scenes used on the site, so all
// the artwork is original and can be changed by editing scenes.mjs.
const TEXELS = 8;

export const hash = (a, b = 0, c = 0, d = 0) => {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647) ^ Math.imul(d | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};

const smooth = (t) => t * t * (3 - 2 * t);
export const noise = (x, y, seed = 0) => {
  const xi = Math.floor(x), yi = Math.floor(y), u = smooth(x - xi), v = smooth(y - yi);
  const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed), c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
};

export const lin = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

export class World {
  constructor(w, h, d) {
    Object.assign(this, { w, h, d, cells: new Uint8Array(w * h * d), mats: [null], ids: new Map(), lights: [] });
  }
  inside(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.w && y < this.h && z < this.d; }
  get(x, y, z) { return this.inside(x, y, z) ? this.cells[x + this.w * (y + this.h * z)] : 0; }
  set(x, y, z, mat) {
    x = Math.round(x); y = Math.round(y); z = Math.round(z);
    if (!this.inside(x, y, z)) return;
    let id = 0;
    if (mat) {
      id = this.ids.get(mat);
      if (id === undefined) { id = this.mats.push(mat) - 1; this.ids.set(mat, id); }
    }
    this.cells[x + this.w * (y + this.h * z)] = id;
  }
  // Inclusive box. `mat` may be a function of the position.
  box(x0, y0, z0, x1, y1, z1, mat) {
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++)
      this.set(x, y, z, typeof mat === 'function' ? mat(x, y, z) : mat);
  }
  light(x, y, z, color, power, reach = 12) { this.lights.push({ x, y, z, c: lin(color).map((v) => v * power), reach }); }
}

// First solid cell along a ray: writes cell, face axis and distance to `hit`.
const hit = { x: 0, y: 0, z: 0, axis: 0, t: 0, id: 0 };
function trace(world, ox, oy, oz, dx, dy, dz, max) {
  const { w, h, d, cells } = world;
  let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
  const ix = dx ? Math.abs(1 / dx) : Infinity, iy = dy ? Math.abs(1 / dy) : Infinity, iz = dz ? Math.abs(1 / dz) : Infinity;
  let tx = dx ? (dx > 0 ? x + 1 - ox : ox - x) * ix : Infinity;
  let ty = dy ? (dy > 0 ? y + 1 - oy : oy - y) * iy : Infinity;
  let tz = dz ? (dz > 0 ? z + 1 - oz : oz - z) * iz : Infinity;
  let t = 0, axis = -1;
  for (;;) {
    if (axis >= 0 && x >= 0 && y >= 0 && z >= 0 && x < w && y < h && z < d) {
      const id = cells[x + w * (y + h * z)];
      if (id) { hit.x = x; hit.y = y; hit.z = z; hit.axis = axis; hit.t = t; hit.id = id; return true; }
    }
    if (tx < ty && tx < tz) { t = tx; tx += ix; x += sx; axis = 0; if (sx > 0 ? x >= w : x < 0) return false; }
    else if (ty < tz) { t = ty; ty += iy; y += sy; axis = 1; if (sy > 0 ? y >= h : y < 0) return false; }
    else { t = tz; tz += iz; z += sz; axis = 2; if (sz > 0 ? z >= d : z < 0) return false; }
    if (t > max) return false;
  }
}

const unit = (v) => { const l = Math.hypot(...v); return v.map((n) => n / l); };
const AO = Array.from({ length: 28 }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / 28), a = i * 2.399963;
  return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)];
});

// Renders rows [y0, y1) and returns RGBA bytes.
export function render(world, view, y0, y1) {
  const { width, scale, pitch, top } = view;
  const c = Math.cos(pitch), s = Math.sin(pitch);
  const sun = view.sun && { dir: unit(view.sun.dir), c: lin(view.sun.color).map((v) => v * view.sun.power) };
  const sky = lin(view.sky.color).map((v) => v * view.sky.power);
  const fade = view.fade && lin(view.fade.color);
  const cache = new Map();
  const out = new Uint8Array(width * (y1 - y0) * 4);

  const shade = (cx, cy, cz, axis, tu, tv, id) => {
    const mat = world.mats[id];
    if (fade && !mat.keep && axis === 2 && cz === world.d - 1 && hash(cx, cy, 77) < view.fade.at(cx, cy)) return fade;
    const base = mat.color(tu, tv, axis === 1 ? 'top' : 'front', cx, cy, cz);
    if (mat.glow) return base.map((v) => v * mat.glow);
    const fu = (tu + 0.5) / TEXELS, fv = (tv + 0.5) / TEXELS, e = 0.001;
    const px = cx + fu, py = axis === 1 ? cy + 1 + e : cy + fv, pz = axis === 1 ? cz + fv : cz + 1 + e;
    let r = 0, g = 0, b = 0;
    if (sun) {
      const ndl = axis === 1 ? sun.dir[1] : sun.dir[2];
      let open = 0;
      for (let i = 0; i < 4; i++) {
        const j = 0.035;
        open += trace(world, px, py, pz, sun.dir[0] + (hash(i, 1) - 0.5) * j, sun.dir[1], sun.dir[2] + (hash(i, 2) - 0.5) * j, 90) ? 0 : 0.25;
      }
      r += sun.c[0] * ndl * open; g += sun.c[1] * ndl * open; b += sun.c[2] * ndl * open;
    }
    let ao = 0;
    for (const [a, q, n] of AO) {
      const blocked = axis === 1 ? trace(world, px, py, pz, a, n, q, view.sky.reach) : trace(world, px, py, pz, a, q, n, view.sky.reach);
      ao += blocked ? 0.35 * (hit.t / view.sky.reach) : 1;
    }
    ao /= AO.length;
    r += sky[0] * ao; g += sky[1] * ao; b += sky[2] * ao;
    for (const l of world.lights) {
      const dx = l.x - px, dy = l.y - py, dz = l.z - pz, dist = Math.hypot(dx, dy, dz);
      if (dist > l.reach) continue;
      const ndl = (axis === 1 ? dy : dz) / dist;
      if (ndl <= 0) continue;
      if (trace(world, px, py, pz, dx / dist, dy / dist, dz / dist, dist - 0.9)) continue;
      const k = (ndl * (1 - dist / l.reach) ** 2 * 6) / (1 + dist * dist * 0.25);
      r += l.c[0] * k; g += l.c[1] * k; b += l.c[2] * k;
    }
    return [base[0] * r, base[1] * g, base[2] * b];
  };

  const far = 200, AA = 2;
  for (let py = y0; py < y1; py++) for (let px = 0; px < width; px++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let k = 0; k < AA * AA; k++) {
      const x = (px + ((k % AA) + 0.5) / AA) / scale;
      const v = top - (py + (Math.floor(k / AA) + 0.5) / AA) / scale;
      const oy = v * c + far * s, oz = -v * s + far * c;
      if (!trace(world, x, oy, oz, 0, -s, -c, 1e4)) continue;
      const { x: cx, y: cy, z: cz, axis, t, id } = hit;
      const hy = oy - s * t, hz = oz - c * t;
      const tu = Math.min(TEXELS - 1, Math.floor((x - cx) * TEXELS));
      const tv = Math.max(0, Math.min(TEXELS - 1, Math.floor((axis === 1 ? hz - cz : hy - cy) * TEXELS)));
      const key = (((cx + world.w * (cy + world.h * cz)) * 2 + (axis === 1 ? 1 : 0)) * TEXELS + tu) * TEXELS + tv;
      let col = cache.get(key);
      if (!col) cache.set(key, (col = shade(cx, cy, cz, axis, tu, tv, id)));
      r += col[0]; g += col[1]; b += col[2]; a++;
    }
    if (!a) continue;
    const o = ((py - y0) * width + px) * 4;
    out[o] = Math.min(1, r / a) ** (1 / 2.2) * 255 + 0.5;
    out[o + 1] = Math.min(1, g / a) ** (1 / 2.2) * 255 + 0.5;
    out[o + 2] = Math.min(1, b / a) ** (1 / 2.2) * 255 + 0.5;
    out[o + 3] = (a / (AA * AA)) * 255;
  }
  return out;
}
