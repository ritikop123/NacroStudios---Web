// Usage: node scripts/pictures/edges.mjs
// Draws the low block terrain where one section meets the next, as public/pictures/edge-<name>.png.
// Each is a seamless strip of 48 blocks by 3, 8 pixels to a block; the section starts below the second row.
// globals.css sets the size on screen.
import sharp from 'sharp';

const COLS = 48, ABOVE = 2, BELOW = 1, PX = 8;
const hex = (code) => [1, 3, 5].map((i) => parseInt(code.slice(i, i + 2), 16));
const tint = (color, by) => color.map((v) => Math.max(0, Math.min(255, Math.round(v * by))));
const random = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };

/** Column heights that step up and down and meet themselves at the ends. */
function terrain(next) {
  const at = [0, 1, 2].map(() => next() * Math.PI * 2);
  return Array.from({ length: COLS }, (_, i) => {
    const x = (i / COLS) * Math.PI * 2;
    const wave = Math.sin(x * 2 + at[0]) * 0.6 + Math.sin(x * 5 + at[1]) * 0.6 + Math.sin(x * 9 + at[2]) * 0.3;
    return Math.round(Math.max(0, Math.min(ABOVE, 1 + wave)));
  });
}

async function edge(name, { flat, top, seed }) {
  const next = random(seed), width = COLS * PX, height = (ABOVE + BELOW) * PX;
  const image = Buffer.alloc(width * height * 4);
  terrain(next).forEach((tallest, col) => {
    for (let up = tallest; up > -BELOW; up--) {
      const light = 0.98 + next() * 0.04;
      const drip = Array.from({ length: PX }, () => 1 + Math.floor(next() * 2));
      for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) {
        const cap = up === tallest && y < drip[x];
        // Below the line only the cap is drawn, so the blocks melt into the section.
        if (up <= 0 && !cap) continue;
        const color = tint(hex(cap ? top : flat), light * (1 + (next() - 0.5) * 0.05));
        image.set([...color, 255], (((ABOVE - up) * PX + y) * width + col * PX + x) * 4);
      }
    }
  });
  const file = new URL(`../../public/pictures/edge-${name}.png`, import.meta.url).pathname;
  const { size } = await sharp(image, { raw: { width, height, channels: 4 } }).png({ palette: true, effort: 10 }).toFile(file);
  console.log(`edge-${name}.png: ${width}x${height}, ${(size / 1024).toFixed(1)} KB`);
}

await edge('questions', { flat: '#245251', top: '#37706a', seed: 7 });
await edge('steps', { flat: '#f08a55', top: '#ffa676', seed: 21 });
await edge('footer', { flat: '#081213', top: '#1b2f31', seed: 40 });
