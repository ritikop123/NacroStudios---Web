// Usage: node scripts/pictures/edges.mjs
// Draws the block terrain where one home page section meets the next, as public/pictures/edge-<name>.png.
// Each is a seamless strip of 48 blocks by 7, 8 pixels to a block; the section starts below the fourth row,
// and the last three rows thin out into its flat colour. globals.css sets the size on screen.
import sharp from 'sharp';

const COLS = 48, ABOVE = 4, BELOW = 3, PX = 8;
const hex = (code) => [1, 3, 5].map((i) => parseInt(code.slice(i, i + 2), 16));
const tint = (color, by) => color.map((v) => Math.max(0, Math.min(255, Math.round(v * by))));
const random = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };

/** Column heights that step up and down and meet themselves at the ends. */
function terrain(next, low, high) {
  const at = [0, 1, 2].map(() => next() * Math.PI * 2);
  return Array.from({ length: COLS }, (_, i) => {
    const x = (i / COLS) * Math.PI * 2;
    const wave = Math.sin(x * 2 + at[0]) * 0.5 + Math.sin(x * 5 + at[1]) * 0.35 + Math.sin(x * 11 + at[2]) * 0.3;
    return Math.round(Math.max(low, Math.min(high, (low + high) / 2 + wave * (high - low) * 0.75)));
  });
}

async function edge(name, { flat, top, body, back, ore, seed }) {
  const next = random(seed), width = COLS * PX, height = (ABOVE + BELOW) * PX;
  const image = Buffer.alloc(width * height * 4);
  const block = (col, row, paint) => {
    for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
      const color = paint(x, y);
      if (color) image.set([...color, 255], ((row * PX + y) * width + col * PX + x) * 4);
    }
  };
  const grain = (color, rough, light = 1) => {
    // Pixels come in short dashes, and each block has a lit top left and a darker bottom right.
    const dashes = Array.from({ length: PX * PX }, () => 1 + (next() - 0.5) * rough);
    return (x, y) => tint(color, light * dashes[y * PX + (x >> 1) * 2] * (x === 0 || y === 0 ? 1.07 : x === PX - 1 || y === PX - 1 ? 0.86 : 1));
  };
  const front = terrain(next, 1, 3), behind = terrain(next, 1, 4);
  for (let col = 0; col < COLS; col++) {
    for (let up = 1; up <= behind[col]; up++) block(col, ABOVE - up, grain(hex(back), 0.12));
    for (let up = front[col]; up > -BELOW; up--) {
      if (up <= 0 && next() > [0.8, 0.42, 0.14][-up]) continue; // thinning out below the line
      const plain = grain(hex(up <= 0 ? flat : body), up <= 0 ? 0.1 : 0.16, 0.95 + next() * 0.1);
      const cap = grain(hex(top), 0.18), drip = Array.from({ length: PX }, () => 2 + Math.floor(next() * 3));
      const veined = ore && up < front[col] && next() < 0.13;
      const vein = Array.from({ length: PX * PX }, (_, i) => i % PX > 0 && i % PX < 7 && i > PX && i < 56 && next() < 0.3);
      block(col, ABOVE - up, (x, y) => (up === front[col] && y < drip[x] ? cap(x, y) : veined && vein[y * PX + x] ? hex(ore) : plain(x, y)));
    }
  }
  const file = new URL(`../../public/pictures/edge-${name}.png`, import.meta.url).pathname;
  const { size } = await sharp(image, { raw: { width, height, channels: 4 } }).png({ palette: true, effort: 10 }).toFile(file);
  console.log(`edge-${name}.png: ${width}x${height}, ${(size / 1024).toFixed(1)} KB`);
}

await edge('questions', { flat: '#245251', body: '#2a5d5b', top: '#58a894', back: '#1a3b3d', ore: '#6fd0bb', seed: 7 });
await edge('steps', { flat: '#f08a55', body: '#e67f4b', top: '#6fb9a4', back: '#a8573a', seed: 21 });
await edge('footer', { flat: '#081213', body: '#0c1818', top: '#2c4446', back: '#8f4527', ore: '#f08a55', seed: 40 });
