// Usage: node scripts/pictures/draw.mjs <desk|servers|keeper> [passes] [pose]
// Draws a scene from this folder in a browser and saves it as public/pictures/<name>.webp. Needs Playwright.
// With a pose the file is <name>-<pose>.webp, and it keeps its full frame so that poses line up.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import sharp from 'sharp';

const { chromium } = createRequire(import.meta.url)('playwright');
const [name, passes = 48, pose = ''] = process.argv.slice(2);
const html = `<!doctype html><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><script type="module" src="/${name}.js"></script>`;
const root = new URL('../../', import.meta.url);
const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  response.setHeader('content-type', pathname === '/' ? 'text/html' : pathname.endsWith('.jpg') ? 'image/jpeg' : 'text/javascript');
  if (pathname === '/') return response.end(html);
  const file = pathname.startsWith('/three/') ? `node_modules${pathname}` : `scripts/pictures${pathname}`;
  try { response.end(await readFile(new URL(file, root))); } catch { response.writeHead(404).end(); }
}).listen(0, '127.0.0.1');
await new Promise((done) => server.once('listening', done));

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', (error) => console.error(error.message));
await page.goto(`http://127.0.0.1:${server.address().port}/?passes=${passes}&pose=${pose}`);
await page.waitForFunction(() => window.picture, null, { timeout: 300_000 });
const png = Buffer.from((await page.evaluate(() => window.picture)).split(',')[1], 'base64');
const file = pose ? `${name}-${pose}.webp` : `${name}.webp`;
const picture = pose ? sharp(png) : sharp(png).trim();
const info = await picture.webp({ quality: 92, alphaQuality: 100, effort: 6 }).toFile(new URL(`public/pictures/${file}`, root).pathname);
console.log(`${file}: ${info.width}x${info.height}, ${Math.round(info.size / 1024)} KB`);
await browser.close();
server.close();
