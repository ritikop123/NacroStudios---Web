// The texts of Minecraft's own menus. A custom escape menu is a picture inside the text of its title or a button.
import { file, type Resources } from './resources';
import type { Findings } from './types';
import { type Data, isData } from './yaml';

/** NacroPacks reads tags such as `<glyph:menu>` in these texts only. In others they would show as text. */
const keys = new Set('menu.game menu.disconnect menu.feedback menu.options menu.playerReporting menu.reportBugs menu.returnToGame menu.sendFeedback gui.stats gui.advancements modmenu.title container.crafting gui.done options.title options.fov options.online options.skinCustomisation options.sounds options.video options.controls options.language options.chat options.resourcepack options.accessibility options.telemetry options.credits_and_attribution'.split(' '));

/** `global` is for every language. NacroPacks copies it to all of them. */
const languageFile = (language: string) => file(`minecraft:${language}`, 'lang', '.json');
const escaped = (resources: Resources): [string, string][] => [...resources.files.keys()].filter((path) => /^assets\/minecraft\/lang\/[^/]+\.json$/.test(path))
  .flatMap((path) => Object.entries(resources.json(path) ?? {})).filter((entry): entry is [string, string] => keys.has(entry[0]) && typeof entry[1] === 'string');

/** The images that the escape menu uses, by ID. */
export function menuImages(resources: Resources, glyphs: [string, Data][]) {
  const texts = escaped(resources).map(([, text]) => text);
  const used = new Set(texts.flatMap((text) => [...text.matchAll(/<(?:glyph|g):([^:>]+)[^>]*>/g)].map(([, id]) => id)));
  for (const [id, { char }] of glyphs) if (typeof char === 'string' && char && texts.some((text) => text.includes(char))) used.add(id);
  return used;
}
export const hasMenu = (resources: Resources) => escaped(resources).length > 0;

/** Gets the images ready for the menu. */
export function readyMenus(resources: Resources, glyphs: [string, Data][], findings: Findings) {
  const used = menuImages(resources, glyphs);
  for (const id of used) {
    const own = glyphs.filter(([name]) => name === id);
    if (!own.length) findings.add('missing', `The image ${id} is not in the pack`, 'escape menu');
    // The texts of Minecraft can only use its default font, and NacroPacks puts images in one of its own.
    for (const [, glyph] of own) glyph.font ??= 'minecraft:default';
  }
}

/** `minecraft_lang_overwrite` of ItemsAdder: changes texts of Minecraft for some languages, or for all. */
export function overwriteTexts(value: unknown, images: Set<string>, resources: Resources, findings: Findings) {
  for (const group of isData(value) ? Object.values(value) : []) {
    if (!isData(group) || !isData(group.entries)) continue;
    const texts: Data = {};
    for (const [key, raw] of Object.entries(group.entries)) {
      const plain = String(raw);
      const text = plain.replace(/:offset_(-?\d+):|%img_offset_(-?\d+)%/g, (_, a, b) => `<shift:${a ?? b}>`)
        .replace(/:(?:[a-z0-9_.-]+:)?([a-z0-9_.-]+):|%img_([a-z0-9_.-]+)%/gi, (all, a, b) => images.has(a ?? b) ? `<glyph:${a ?? b}>` : all);
      if (text !== plain && !keys.has(key)) { findings.add('check', 'Texts with an image in them, which NacroPacks can only show in the escape menu', key); continue; }
      texts[key] = text.replace(/&(?=[0-9a-fk-or])/gi, '§');
    }
    const languages = (Array.isArray(group.languages) ? group.languages : [group.languages ?? 'ALL']).map((name) => String(name).toLowerCase());
    for (const language of languages.includes('all') ? ['global'] : languages) {
      if (/^[a-z0-9_]+$/.test(language)) resources.write(languageFile(language), { ...resources.json(languageFile(language)), ...texts });
    }
  }
}
