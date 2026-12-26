import names from './vanilla.json';

const set = (text: string) => new Set(text.split(' '));
/** The names of the files Minecraft already has, so a pack may use them without bringing them (scripts/vanilla-names.mjs). */
export const vanilla = { textures: set(names.textures), models: set(names.models), materials: names.items.split(' ') };
