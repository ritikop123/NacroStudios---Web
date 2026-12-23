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

/** A block world. Cells placed after `startBuild()` drop into place as the visitor scrolls. */
export class World {
  constructor(w, h, d) {
    Object.assign(this, { w, h, d, cells: new Uint8Array(w * h * d), built: new Uint8Array(w * h * d), mats: [null], lights: [], building: 0 });
  }
  startBuild() { this.building = 1; }
  index(x, y, z) { return x + this.w * (y + this.h * z); }
  inside(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.w && y < this.h && z < this.d; }
  get(x, y, z) { return this.inside(x, y, z) ? this.cells[this.index(x, y, z)] : 0; }
  set(x, y, z, mat) {
    if (!this.inside(x, y, z)) return;
    const i = this.index(x, y, z);
    let id = 0;
    if (mat) { id = this.mats.indexOf(mat); if (id < 0) id = this.mats.push(mat) - 1; }
    this.cells[i] = id;
    this.built[i] = id ? this.building : 0;
  }
  /** Inclusive box. `mat` may be a function of the position. */
  box(x0, y0, z0, x1, y1, z1, mat) {
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++)
      this.set(x, y, z, typeof mat === 'function' ? mat(x, y, z) : mat);
  }
  light(x, y, z, color, power, reach = 12) { this.lights.push({ x, y, z, color, power, reach }); }

  /** Distance to the first block along a ray, or Infinity. */
  trace(ox, oy, oz, dx, dy, dz, max) {
    const { w, h, d, cells } = this;
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz), t = 0;
    const sx = Math.sign(dx), sy = Math.sign(dy), sz = Math.sign(dz);
    const ix = Math.abs(1 / dx), iy = Math.abs(1 / dy), iz = Math.abs(1 / dz);
    let tx = dx ? (dx > 0 ? x + 1 - ox : ox - x) * ix : Infinity;
    let ty = dy ? (dy > 0 ? y + 1 - oy : oy - y) * iy : Infinity;
    let tz = dz ? (dz > 0 ? z + 1 - oz : oz - z) * iz : Infinity;
    while (t <= max) {
      if (x >= 0 && y >= 0 && z >= 0 && x < w && y < h && z < d && cells[x + w * (y + h * z)]) return t;
      if (tx < ty && tx < tz) { t = tx; tx += ix; x += sx; } else if (ty < tz) { t = ty; ty += iy; y += sy; } else { t = tz; tz += iz; z += sz; }
    }
    return Infinity;
  }
}
