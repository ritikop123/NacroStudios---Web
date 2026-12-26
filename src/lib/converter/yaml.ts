// YAML as Minecraft plugins read it: version 1.1, but a plain y or n is a letter and not a yes or no.
import { type Document, type DocumentOptions, isMap, isScalar, parseDocument, type ScalarTag, stringify, type Tags } from 'yaml';

export type Data = Record<string, unknown>;
export const isData = (value: unknown): value is Data => typeof value === 'object' && value !== null && !Array.isArray(value) && !(value instanceof Date);

const letters = (tags: Tags): Tags => tags.map((tag) => {
  if (typeof tag === 'string' || tag.tag !== 'tag:yaml.org,2002:bool') return tag;
  const word = (tag as ScalarTag).identify?.(true) ? /^(?:yes|Yes|YES|true|True|TRUE|on|On|ON)$/ : /^(?:no|No|NO|false|False|FALSE|off|Off|OFF)$/;
  return { ...tag, test: word } as ScalarTag;
});
const options: DocumentOptions & { version: '1.1'; customTags: (tags: Tags) => Tags } = { version: '1.1', customTags: letters };

/**
 * The top-level entries of a config, in order. A list and not an object, so an ID that is used twice shows up twice.
 * The library only builds plain data: tags that ask for a program's own types are ignored.
 */
export function readYaml(text: string): [string, unknown][] {
  // Repeated keys are allowed, as the plugins allow them. Repeated IDs are reported by the checks.
  const doc: Document = parseDocument(text.replace(/^\uFEFF/, ''), { ...options, uniqueKeys: false, logLevel: 'silent' });
  if (doc.errors.length) throw new Error(doc.errors[0].message.split('\n')[0].replace(/:$/, ''));
  if (!isMap(doc.contents)) return [];
  return doc.contents.items.map(({ key, value }) => [
    String(isScalar(key) ? key.source ?? key.value : key),
    (value as { toJS?: (doc: Document) => unknown } | null)?.toJS?.(doc) ?? null,
  ]);
}

export const writeYaml = (entries: Iterable<[string, unknown]>) =>
  stringify(Object.fromEntries(entries), { ...options, lineWidth: 0, aliasDuplicateObjects: false, indentSeq: false });
