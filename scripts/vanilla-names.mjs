// `node scripts/vanilla-names.mjs`: lists the names of Minecraft's own textures, models and items in
// src/lib/converter/vanilla.json. The Pack Converter needs them to tell a missing file from one the game already has.
// Only names are kept, none of the files. Run it again for a new Minecraft version. Needs `unzip`.
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const json = async (url) => (await fetch(url)).json();
const manifest = await json('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json');
// Older ones too, because packs still use names that were later changed.
const versions = [manifest.latest.release, '1.21.11', '1.21.4', '1.20.4'];
const folder = await mkdtemp(join(tmpdir(), 'vanilla-'));
const textures = new Set();
const models = new Set();
const items = new Set();
for (const id of versions) {
  const { downloads } = await json(manifest.versions.find((version) => version.id === id).url);
  const jar = join(folder, `${id}.jar`);
  await writeFile(jar, Buffer.from(await (await fetch(downloads.client.url)).arrayBuffer()));
  for (const path of execFileSync('unzip', ['-Z1', jar], { maxBuffer: 1e8 }).toString().split('\n')) {
    const [, kind, name] = path.match(/^assets\/minecraft\/(textures|models|items)\/(.+)\.(?:png|json)$/) ?? [];
    if (kind === 'textures') textures.add(name);
    if (kind === 'models') models.add(name);
    if (kind === 'items' && id === versions[0]) items.add(name.toUpperCase());
  }
}
await rm(folder, { recursive: true });
const text = (names) => [...names].sort().join(' ');
await writeFile('src/lib/converter/vanilla.json', `${JSON.stringify({ textures: text(textures), models: text(models), items: text(items) }, null, 1)}\n`);
console.log(`${textures.size} textures, ${models.size} models and ${items.size} items from ${versions.join(', ')}`);
