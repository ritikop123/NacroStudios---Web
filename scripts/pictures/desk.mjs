// Usage: node scripts/pictures/desk.mjs [passes]
// Draws scripts/pictures/desk.html in a browser and saves it as public/pictures/desk.webp. Needs Playwright.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import sharp from 'sharp';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../../', import.meta.url);
const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  const file = pathname.startsWith('/three/') ? `node_modules${pathname}` : 'scripts/pictures/desk.html';
  response.setHeader('content-type', file.endsWith('.js') ? 'text/javascript' : 'text/html');
  try { response.end(await readFile(new URL(file, root))); } catch { response.writeHead(404).end(); }
}).listen(0, '127.0.0.1');
await new Promise((done) => server.once('listening', done));

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', (error) => console.error(error.message));
await page.goto(`http://127.0.0.1:${server.address().port}/?passes=${process.argv[2] ?? 48}`);
await page.waitForFunction(() => window.picture, null, { timeout: 300_000 });
const png = Buffer.from((await page.evaluate(() => window.picture)).split(',')[1], 'base64');
const info = await sharp(png).trim().webp({ quality: 92, alphaQuality: 100, effort: 6 }).toFile(new URL('public/pictures/desk.webp', root).pathname);
console.log(`desk.webp: ${info.width}x${info.height}, ${Math.round(info.size / 1024)} KB`);
await browser.close();
server.close();
