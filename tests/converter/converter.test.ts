import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { maxFiles, safePath } from '@/lib/converter/archive';
import { cleanId, fixIds, guessMaterial, idProblems, prefixIds, titled, withKind, withMaterial, wornOnBack } from '@/lib/converter/ids';
import type { Project } from '@/lib/converter/project';
import type { Level, Report, Row } from '@/lib/converter/types';
import { readYaml, writeYaml } from '@/lib/converter/yaml';
import { asura, asuraNames, type Files, model, nexo, open, png, zip } from './packs';

const build = (project: Project, rows: Row[] = project.analysis().rows, name = project.name) => {
  const { parts, report, fileName } = project.build(rows, name);
  const bytes = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) { bytes.set(part, at); at += part.length; }
  const files = unzipSync(bytes);
  const text = (path: string) => strFromU8(files[path]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { paths: Object.keys(files).sort(), files, text, yaml: (path: string): any => Object.fromEntries(readYaml(text(path))), report, fileName };
};
const found = (report: Report, level: Level) => report.findings.filter((finding) => finding.level === level);
const problem = (files: Files | Uint8Array<ArrayBuffer>) => open(files).then(() => 'opened', (error) => error.problem);

describe('detection', () => {
  it('knows a Nexo pack, also inside another folder', async () => expect((await open(nexo)).type).toBe('nexo'));
  it('knows Nexo by nexo_item alone', async () => {
    expect((await open({ 'a/recipes/shapeless/x.yml': 'x:\n  result: { nexo_item: y }\n  ingredients: { A: { minecraft_type: DIRT } }\n' })).type).toBe('nexo');
  });
  it('knows a pack with only models', async () => expect((await open(asura)).type).toBe('models'));
  it('says Oraxen and ItemsAdder are recognised', async () => {
    const assets = { 'assets/a/models/b.json': model('a:b') };
    expect(await problem({ ...assets, 'items/a.yml': 'a:\n  material: PAPER\n  Mechanics:\n    furniture:\n      drop:\n        loots:\n        - oraxen_item: a\n' })).toBe('oraxen');
    expect(await problem({ ...assets, 'Oraxen/items/a.yml': 'a:\n  material: PAPER\n  Pack:\n    model: a:b\n' })).toBe('oraxen');
    expect(await problem({ ...assets, 'contents/a/configs/a.yml': 'info:\n  namespace: a\nitems:\n  b:\n    display_name: B\n' })).toBe('itemsadder');
  });
  it('refuses other files', async () => {
    expect(await problem({ 'notes.txt': 'hello' })).toBe('unsupported');
    expect(await problem({ 'config.yml': 'a: 1\n' })).toBe('unsupported');
    expect(await problem(new Uint8Array(200))).toBe('notArchive');
  });
  it('opens a pack that is zipped twice', async () => {
    const project = await open({ 'Read me.txt': 'hi', 'Asura.zip': zip(asura) });
    expect(project.analysis().rows).toHaveLength(7);
    expect(project.name).toBe('Asura');
  });
  it('opens the packs in external_packs of a Nexo pack', async () => {
    const { 'Ruby Set/Nexo/pack/assets/nexo/models/item/ruby_chair.json': chair, ...rest } = nexo;
    const project = await open({ ...rest, 'Ruby Set/Nexo/pack/external_packs/Chair.zip': zip({ 'assets/nexo/models/item/ruby_chair.json': chair }) });
    expect(found(project.analysis().report, 'missing')).toEqual([]);
  });
});

describe('things to wear', () => {
  const assets = (name: string, more: object = {}) => ({ [`assets/a/models/${name}.json`]: model(`a:${name}`, more), [`assets/a/textures/${name}.png`]: png });

  it('puts wings on the back, through the helmet slot', async () => {
    const out = build(await open({ ...assets('fire_wings', { display: { head: { scale: [0, 0, 0] } } }) }, 'Fire.zip'));
    expect(out.yaml('items/fire.yml').fire_wings).toEqual({
      itemname: 'Fire Wings', material: 'PAPER', Pack: { model: 'fire:worn/fire_wings' }, Components: { equippable: { slot: 'HEAD' } },
    });
    const worn = JSON.parse(out.text('pack/external_packs/Fire/assets/fire/models/worn/fire_wings.json'));
    expect(worn.parent).toBe('a:fire_wings');
    // The plate is 16 by 16 and 1 thick, from z 0 to 1. Its middle comes 4 below the neck, and its front 2.5 behind it.
    expect(worn.display.head).toEqual({ rotation: [0, 0, 0], scale: [1.6, 1.6, 1.6], translation: [0, -12.8, 16.8] });
    expect(JSON.parse(out.text('pack/external_packs/Fire/assets/a/models/fire_wings.json')).display.head.scale).toEqual([0, 0, 0]);
  });
  it('keeps the place that the maker chose on the back', async () => {
    const head = { rotation: [0, 180, 0], translation: [0, -20, 10], scale: [2, 2, 2] };
    const out = build(await open(assets('backpack', { display: { head } }), 'Bags.zip'));
    expect(JSON.parse(out.text('pack/external_packs/Bags/assets/bags/models/worn/backpack.json')).display.head).toEqual(head);
  });
  it('makes an elytra when the pack has a texture for it', async () => {
    const project = await open({ ...assets('ice_wings'), 'assets/a/textures/entity/equipment/wings/ice.png': png }, 'Ice.zip');
    expect(project.analysis().rows).toMatchObject([{ kind: 'elytra', material: 'ELYTRA' }]);
    expect(build(project).yaml('items/ice.yml').ice_wings).toEqual({
      itemname: 'Ice Wings', material: 'ELYTRA', Pack: { model: 'a:ice_wings' }, CustomArmor: { id: 'ice_wings', elytra: 'a:entity/equipment/wings/ice' },
    });
    const other = build(project, project.analysis().rows.map((row) => withKind(row, 'back'))).yaml('items/ice.yml').ice_wings;
    expect(other).toMatchObject({ material: 'PAPER', Components: { equippable: { slot: 'HEAD' } } });
    expect(other.CustomArmor).toBeUndefined();
  });
  it('makes a Nexo item with only a texture wearable, and keeps its other settings', async () => {
    const project = await open({ 'Nexo/items/a.yml': 'cape:\n  material: PAPER\n  Pack:\n    texture: a:cape\n    custom_model_data: 5\n  Components:\n    max_stack_size: 1\n', 'Nexo/pack/assets/a/textures/cape.png': png }, 'Capes.zip');
    const { rows } = project.analysis();
    expect(rows[0].kind).toBe('item');
    const out = build(project, [withKind(rows[0], 'back')], 'Capes');
    expect(out.yaml('items/capes.yml').cape).toMatchObject({ Pack: { model: 'capes:worn/cape', custom_model_data: 5 }, Components: { max_stack_size: 1, equippable: { slot: 'HEAD' } } });
    expect(JSON.parse(out.text('pack/external_packs/Capes/assets/capes/models/worn/cape.json'))).toMatchObject({ parent: 'item/generated', textures: { layer0: 'a:cape' } });
  });
});

describe('a pack with only models', () => {
  it('turns the Asura pack into 7 items', async () => {
    const project = await open(asura, 'Asura.zip');
    const { rows, report } = project.analysis();
    expect(rows.map(({ id }) => id)).toEqual(asuraNames);
    expect(rows.filter(({ material }) => material === 'PAPER')).toHaveLength(6);
    expect(rows.find(({ id }) => id === 'asura_sword')).toMatchObject({ material: 'NETHERITE_SWORD', kind: 'tool', name: 'Asura Sword' });
    expect(found(report, 'missing')).toEqual([]);
    expect(rows.find(({ id }) => id === 'asura_wings')).toMatchObject({ material: 'PAPER', kind: 'back' });

    const out = build(project);
    expect(out.fileName).toBe('Asura-for-NacroPacks.zip');
    expect(out.paths).toHaveLength(17);
    expect(found(out.report, 'warning').find(({ text }) => /worn on the head/.test(text))?.where).toHaveLength(6);
    expect(found(out.report, 'warning').find(({ text }) => /helmet slot/.test(text))?.where).toEqual(['asura_wings']);
    expect(out.paths.filter((path) => !path.startsWith('pack/external_packs/Asura/assets/asura/'))).toEqual(['README.txt', 'items/asura.yml']);
    expect(out.yaml('items/asura.yml').asura_sword).toEqual({ itemname: 'Asura Sword', material: 'NETHERITE_SWORD', Pack: { model: 'asura:asura_sword' } });
    expect(out.text('README.txt')).toContain('/nacropacks give asura_card_coin 1');
    expect(out.text('README.txt')).toContain('5. To see every item, use /nacropacks inv');
  });
  it('leaves out models that are parents, and keeps their files', async () => {
    const project = await open({ 'assets/a/models/item/base.json': model('a:x'), 'assets/a/models/item/gem.json': { parent: 'a:item/base' }, 'assets/a/textures/x.png': png });
    expect(project.analysis().rows.map(({ id }) => id)).toEqual(['gem']);
    expect(build(project).paths).toContain('pack/external_packs/My_Pack/assets/a/models/item/base.json');
  });
  it('writes furniture when the visitor chooses it', async () => {
    const project = await open({ 'assets/a/models/chair.json': model('a:x'), 'assets/a/textures/x.png': png });
    const [row] = project.analysis().rows;
    expect(row.kind).toBe('item');
    expect(build(project, [{ ...withKind(row, 'furniture'), id: 'oak_chair' }]).yaml('items/my_pack.yml').oak_chair.Mechanics.furniture)
      .toEqual({ hitbox: { barriers: ['0,0,0'] }, drop: { silktouch: false, loots: [{ nacro_item: 'oak_chair' }] } });
  });
  it('makes flat items when there are only textures', async () => {
    const project = await open({ 'assets/a/textures/item/ruby_axe.png': png, 'assets/a/textures/gui/menu.png': png });
    expect(build(project).yaml('items/my_pack.yml')).toEqual({ ruby_axe: { itemname: 'Ruby Axe', material: 'NETHERITE_AXE', Pack: { parent_model: 'item/handheld', texture: 'a:item/ruby_axe' } } });
  });
});

describe('a Nexo pack', () => {
  it('leaves no nexo_item and keeps the nexo namespace', async () => {
    const project = await open(nexo, 'Ruby Set.zip');
    const out = build(project);
    expect(out.paths).toEqual([
      'README.txt', 'glyphs/ruby_set.yml', 'items/ruby_set.yml',
      'pack/external_packs/Ruby_Set/assets/nexo/models/item/ruby_chair.json',
      ...['font/ruby', 'item/ruby_chair', 'item/ruby_sword'].map((name) => `pack/external_packs/Ruby_Set/assets/nexo/textures/${name}.png`),
      'recipes/shaped/ruby_set.yml',
    ]);
    for (const path of out.paths) if (path.endsWith('.yml')) expect(out.text(path)).not.toContain('nexo_item');
    const items = out.yaml('items/ruby_set.yml');
    expect(items.ruby_chair.Pack.model).toBe('nexo:item/ruby_chair');
    expect(items.ruby_chair.Mechanics.furniture.drop.loots[0].nacro_item).toBe('ruby_chair');
    expect(out.yaml('glyphs/ruby_set.yml').ruby_icon).toEqual({ texture: 'nexo:font/ruby', ascent: 8, height: 9, char: 'ꐀ' });
    expect(found(out.report, 'missing')).toEqual([]);
  });
  it('keeps unknown options and asks to check them', async () => {
    const out = build(await open(nexo));
    expect(out.yaml('items/ruby_set.yml').ruby_chair.shiny_new_option).toBe(true);
    expect(found(out.report, 'check')[0].where).toEqual(['ruby_chair: shiny_new_option is not an option we know']);
  });
  it('updates every reference when the IDs get a prefix', async () => {
    const project = await open(nexo);
    const out = build(project, prefixIds(project.analysis().rows, 'shop_'));
    const items = out.yaml('items/ruby_set.yml');
    expect(Object.keys(items)).toEqual(['shop_ruby_sword', 'shop_ruby_chair']);
    expect(items.shop_ruby_sword.Components.use_remainder.nacro_item).toBe('shop_ruby_chair');
    expect(items.shop_ruby_chair.Mechanics.furniture.drop.loots[0].nacro_item).toBe('shop_ruby_chair');
    expect(items.shop_ruby_chair.Mechanics.furniture.evolution.next_stage).toBe('shop_ruby_sword');
    const recipe = out.yaml('recipes/shaped/ruby_set.yml').ruby_sword_recipe;
    expect(recipe.result.nacro_item).toBe('shop_ruby_sword');
    expect(recipe.ingredients).toMatchObject({ N: { minecraft_type: 'STICK' } });
    expect(JSON.stringify(recipe)).toContain('shop_ruby_chair');
    expect(items.shop_ruby_chair.Pack.model).toBe('nexo:item/ruby_chair');
    expect(out.text('README.txt')).toContain('- shop_ruby_chair: shiny_new_option');
  });
  it('writes only what the visitor changed', async () => {
    const project = await open(nexo);
    const [sword, chair] = project.analysis().rows;
    const out = build(project, [withMaterial({ ...sword, name: 'Blade' }, 'netherite sword'), { ...chair, keep: false }]);
    expect(out.yaml('items/ruby_set.yml')).toEqual({ ruby_sword: { itemname: 'Blade', material: 'NETHERITE_SWORD', Pack: { parent_model: 'item/handheld', texture: 'nexo:item/ruby_sword' }, Components: { use_remainder: { nacro_item: 'ruby_chair' } } } });
    expect(found(out.report, 'missing')[0].text).toContain('ruby_chair was left out');
  });
  it('lists both items when an ID is used twice', async () => {
    const project = await open({ 'items/a.yml': 'gem:\n  material: PAPER\n  Pack: { texture: item/apple }\ngem:\n  material: STICK\n  Pack: { texture: item/stick }\n' });
    const { rows } = project.analysis();
    expect([...idProblems(rows).values()]).toEqual(['twice', 'twice']);
    expect(() => project.build(rows, 'x')).toThrow();
    expect(Object.keys(build(project, fixIds(rows)).yaml('items/my_pack.yml'))).toEqual(['gem', 'gem_2']);
  });
});

describe('previews', () => {
  it('reads boxes, uv and rotation for the 3D view', async () => {
    const preview = (await open(asura)).preview(0);
    if (preview.kind !== 'model') throw new Error(preview.kind);
    expect(preview.textures).toHaveLength(1);
    expect(preview.boxes[0].faces.north).toEqual({ uv: [0, 0, 16, 16], turn: 0, texture: 0 });
    expect(preview.boxes[0].faces.south!.uv).toEqual([0, 0, 16, 16]);
  });
  it('shows flat textures, and still converts what it cannot show', async () => {
    const project = await open(nexo);
    expect(project.preview(0).kind).toBe('flat');
    const broken = await open({ 'assets/a/models/odd.json': { elements: [{ from: 'x' }, null, { from: [0, 0, 0], to: [1, 1, 1], faces: { up: { texture: '#none' } } }] } });
    expect(broken.preview(0).kind).toBe('none');
    expect(Object.keys(build(broken).yaml('items/my_pack.yml'))).toEqual(['odd']);
  });
});

describe('checks', () => {
  it('reports missing textures and parents, but not the ones Minecraft has', async () => {
    const project = await open({
      'assets/a/models/one.json': { parent: 'a:gone', textures: { layer0: 'a:lost', layer1: 'item/apple', layer2: 'item/not_a_real_item' } },
      'assets/a/models/two.json': { parent: 'item/generated', textures: { layer0: 'minecraft:item/diamond' } },
    });
    const missing = found(project.analysis().report, 'missing');
    expect(missing.map(({ text }) => text)).toEqual(['The model a:gone is not in the pack', 'The texture a:lost is not in the pack', 'The texture minecraft:item/not_a_real_item is not in the pack']);
    expect(missing[0].where).toEqual(['assets/a/models/one.json']);
  });
  it('names the files with mistakes and goes on', async () => {
    const project = await open({ ...nexo, 'Ruby Set/Nexo/items/bad.yml': 'a: [1\nb: "', 'Ruby Set/Nexo/pack/assets/nexo/models/bad.json': '{ nope' });
    const errors = found(project.analysis().report, 'error').flatMap(({ where }) => where).join('\n');
    expect(errors).toContain('items/bad.yml');
    expect(errors).toContain('models/bad.json');
    expect(project.analysis().rows).toHaveLength(2);
  });
  it('drops files that do not belong in a pack', async () => {
    const out = build(await open({ ...asura, 'Asura/assets/asura/run.js': 'x', 'Asura/plugin.jar': 'x' }));
    expect(out.paths.some((path) => /run\.js|\.jar/.test(path))).toBe(false);
    expect(found(out.report, 'skipped').flatMap(({ where }) => where)).toEqual(expect.arrayContaining(['Asura/assets/asura/run.js', 'Asura/plugin.jar']));
  });
  it('guesses materials from whole words', () => {
    expect(['ruby_pickaxe', 'ruby_axe', 'Fire-Hoe', 'long_bow', 'elbow', 'shield', 'swordfish'].map(guessMaterial))
      .toEqual(['NETHERITE_PICKAXE', 'NETHERITE_AXE', 'NETHERITE_HOE', 'BOW', 'PAPER', 'SHIELD', 'PAPER']);
  });
  it('warns about wings and backpacks, but not about hats', () => {
    expect(['asura_wings', 'red_backpack', 'santa_hat', 'wingless'].map(wornOnBack)).toEqual([true, true, false, false]);
  });
  it('makes IDs and names', () => {
    expect(cleanId('Épée du Roi!')).toBe('epee_du_roi');
    expect(titled('asura_card_coin')).toBe('Asura Card Coin');
  });
});

describe('unsafe packs', () => {
  it('ignores paths that lead out of the pack', async () => {
    expect(['../a', 'a/../../b', '/etc/passwd', 'C:\\a', '..\\a', '\\\\host\\a'].map(safePath)).toEqual(Array(6).fill(undefined));
    expect(safePath('a\\b//./c')).toBe('a/b/c');
    const project = await open({ ...asura, '../../assets/evil/models/a.json': '{}', '/assets/evil/models/b.json': '{}' });
    expect(project.analysis().rows).toHaveLength(7);
    expect(found(project.analysis().report, 'skipped')[0].where).toHaveLength(2);
    expect(build(project).paths.some((path) => /evil|\.\./.test(path))).toBe(false);
  });
  it('stops at too many files, too many bytes, a password or damage', async () => {
    expect(await problem(zip(Object.fromEntries(Array.from({ length: maxFiles + 1 }, (_, i) => [`${i}`, '']))))).toBe('tooMany');
    const central = (bytes: Uint8Array) => { let at = bytes.length - 22; while (bytes[at] !== 0x50 || bytes[at + 1] !== 0x4b || bytes[at + 2] !== 1) at -= 1; return at; };
    const huge = zip(asura);
    new DataView(huge.buffer, huge.byteOffset).setUint32(central(huge) + 24, 0x30000000, true);
    expect(await problem(huge)).toBe('tooBig');
    const locked = zip(asura);
    locked[central(locked) + 8] |= 1;
    expect(await problem(locked)).toBe('encrypted');
    expect(await problem(zip(asura).slice(0, -40))).toBe('corrupted');
  });
  it('does not unpack more than a file says it holds', async () => {
    const bomb = zip({ 'assets/a/models/a.json': `{"textures":{"0":"${'a'.repeat(1e6)}"}}` });
    let at = bomb.length - 22;
    while (bomb[at] !== 0x50 || bomb[at + 1] !== 0x4b || bomb[at + 2] !== 1) at -= 1;
    new DataView(bomb.buffer, bomb.byteOffset).setUint32(at + 24, 10, true);
    const outcome = await open(bomb).then((project) => project.analysis().rows.length, (error) => error.problem);
    expect(outcome === 0 || outcome === 'corrupted' || outcome === 'unsupported').toBe(true);
  });
});

describe('YAML', () => {
  it('reads and writes it as Minecraft plugins do', () => {
    const entries = readYaml('a:\n  y: 1\n  N: on\n  z: "yes"\n  t: "12:30"\n  n: "0123"\n  list: [0,0,0]\n  c: "#ff0000"\n  s: 0,1,0 15\n');
    expect(entries).toEqual([['a', { y: 1, N: true, z: 'yes', t: '12:30', n: '0123', list: [0, 0, 0], c: '#ff0000', s: '0,1,0 15' }]]);
    const text = writeYaml(entries);
    expect(text).toMatch(/^ {2}y: 1$/m);
    expect(text).toMatch(/z: "yes"/);
    expect(text).toMatch(/t: "12:30"/);
    expect(text).toMatch(/n: "0123"/);
    expect(readYaml(text)).toEqual(entries);
  });
  it('does not run or build anything', () => {
    expect(readYaml('a: !!javax.script.ScriptEngineManager [x]\n__proto__:\n  bad: true\n')[0]).toEqual(['a', ['x']]);
    expect(({} as { bad?: boolean }).bad).toBeUndefined();
    const bomb = ['a0: &a0 [x,x,x,x,x,x,x,x,x]', ...Array.from({ length: 9 }, (_, i) => `a${i + 1}: &a${i + 1} [${Array(9).fill(`*a${i}`).join(',')}]`)].join('\n');
    expect(() => readYaml(bomb)).toThrow();
  });
});
