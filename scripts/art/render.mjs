// Usage: npm run art            renders every scene to public/art
//        npm run art -- hero    renders the named scenes only
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { render } from './engine.mjs';
import { scenes } from './scenes.mjs';

const rows = (view) => Math.round((view.top - view.bottom) * view.scale);

if (isMainThread) {
  const { default: sharp } = await import('sharp');
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(scenes);
  for (const name of names) {
    const { view } = scenes[name]();
    const height = rows(view), step = 40, parts = [];
    let next = 0;
    await Promise.all(Array.from({ length: availableParallelism() }, () => new Promise((done, fail) => {
      const worker = new Worker(fileURLToPath(import.meta.url), { workerData: { name } });
      const feed = () => {
        if (next >= height) { worker.terminate(); return done(); }
        worker.postMessage([next, Math.min(height, next + step)]);
        next += step;
      };
      worker.on('message', ({ from, data }) => { parts[from / step] = Buffer.from(data); feed(); });
      worker.on('error', fail);
      feed();
    })));
    const file = fileURLToPath(new URL(`../../public/art/${name}.webp`, import.meta.url));
    await sharp(Buffer.concat(parts), { raw: { width: view.width, height, channels: 4 } }).webp({ quality: 86, alphaQuality: 90, smartSubsample: true }).toFile(file);
    console.log(`${name}: ${view.width}x${height}`);
  }
} else {
  const { world, view } = scenes[workerData.name]();
  parentPort.on('message', ([from, to]) => parentPort.postMessage({ from, data: render(world, view, from, to) }));
}
