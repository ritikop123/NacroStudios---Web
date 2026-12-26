// Opens zip files (and RAR files, which many packs are wrapped in) without trusting anything they say.
import { inflateSync } from 'fflate';
import { PackError } from './types';

export const maxFiles = 25_000;
export const maxBytes = 600 * 1024 * 1024;

export type Entry = { path: string; size: number; read: () => Uint8Array<ArrayBuffer> };
/** What is still allowed, shared by an archive and the archives inside it. */
export type Budget = { files: number; bytes: number };
export type Opened = { entries: Entry[]; unsafe: string[] };
export type Unrar = (bytes: Uint8Array<ArrayBuffer>, take: (path: string, size: number) => boolean) => Promise<Entry[]>;

export const newBudget = (): Budget => ({ files: maxFiles, bytes: maxBytes });

/** The path with forward slashes, or undefined for one that could end up outside the pack's own folder. */
export function safePath(raw: string) {
  const path = raw.replaceAll('\\', '/');
  if (path.startsWith('/') || /^[a-z]:/i.test(path) || path.includes('..') || /[\0-\x1f]/.test(path)) return undefined;
  return path.split('/').filter((part) => part && part !== '.').join('/') || undefined;
}

const clutter = (path: string) => /(^|\/)(__MACOSX\/|\.git\/|\.DS_Store$|Thumbs\.db$|desktop\.ini$)/i.test(path);

function spend(budget: Budget, size: number) {
  budget.files -= 1;
  budget.bytes -= size;
  if (budget.files < 0) throw new PackError('tooMany');
  if (budget.bytes < 0) throw new PackError('tooBig');
}

const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(bytes: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const starts = (bytes: Uint8Array, ...magic: number[]) => magic.every((byte, i) => bytes[i] === byte);
export function archiveKind(bytes: Uint8Array) {
  if (starts(bytes, 0x50, 0x4b, 3, 4) || starts(bytes, 0x50, 0x4b, 5, 6)) return 'zip';
  if (starts(bytes, 0x52, 0x61, 0x72, 0x21, 0x1a, 7)) return 'rar';
  if (starts(bytes, 0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c)) return '7z';
  return undefined;
}

/**
 * Reads the list at the end of a zip. Files are unpacked only when they are read, into a space no larger than the size
 * that was counted, so a zip cannot grow past the limits by lying about its sizes.
 */
function openZip(bytes: Uint8Array<ArrayBuffer>, budget: Budget): Opened {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const corrupted = () => new PackError('corrupted');
  try {
    let end = bytes.length - 22;
    const furthest = Math.max(0, end - 0xffff);
    while (end >= furthest && view.getUint32(end, true) !== 0x06054b50) end -= 1;
    if (end < furthest) throw corrupted();
    let count = view.getUint16(end + 10, true);
    let at = view.getUint32(end + 16, true);
    if ((count === 0xffff || at === 0xffffffff) && end >= 20 && view.getUint32(end - 20, true) === 0x07064b50) {
      const wide = Number(view.getBigUint64(end - 12, true));
      if (view.getUint32(wide, true) !== 0x06064b50) throw corrupted();
      count = Number(view.getBigUint64(wide + 32, true));
      at = Number(view.getBigUint64(wide + 48, true));
    }
    if (count > maxFiles) throw new PackError('tooMany');

    const entries: Entry[] = [];
    const unsafe: string[] = [];
    for (let i = 0; i < count; i++) {
      if (view.getUint32(at, true) !== 0x02014b50) throw corrupted();
      const flags = view.getUint16(at + 8, true);
      const method = view.getUint16(at + 10, true);
      const crc = view.getUint32(at + 16, true);
      let packed = view.getUint32(at + 20, true);
      let size = view.getUint32(at + 24, true);
      const nameLength = view.getUint16(at + 28, true);
      const extraLength = view.getUint16(at + 30, true);
      let offset = view.getUint32(at + 42, true);
      const raw = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
      const extraEnd = at + 46 + nameLength + extraLength;
      for (let extra = at + 46 + nameLength; extra + 4 <= extraEnd; extra += 4 + view.getUint16(extra + 2, true)) {
        if (view.getUint16(extra, true) !== 1) continue;
        let field = extra + 4;
        const wide = () => { const value = Number(view.getBigUint64(field, true)); field += 8; return value; };
        if (size === 0xffffffff) size = wide();
        if (packed === 0xffffffff) packed = wide();
        if (offset === 0xffffffff) offset = wide();
      }
      at = extraEnd + view.getUint16(at + 32, true);

      spend(budget, size);
      const path = safePath(raw);
      if (!path) { if (raw) unsafe.push(raw); continue; }
      if (/[/\\]$/.test(raw) || clutter(path)) continue;
      if (flags & 1) throw new PackError('encrypted');
      if (method !== 0 && method !== 8) throw new PackError('corrupted', path);
      entries.push({
        path, size,
        read() {
          try {
            if (view.getUint32(offset, true) !== 0x04034b50) throw corrupted();
            const start = offset + 30 + view.getUint16(offset + 26, true) + view.getUint16(offset + 28, true);
            const data = bytes.subarray(start, start + packed);
            const out = method === 0 ? data.slice() : inflateSync(data, { out: new Uint8Array(size) }) as Uint8Array<ArrayBuffer>;
            if (out.length !== size || crc32(out) !== crc) throw corrupted();
            return out;
          } catch {
            throw new PackError('corrupted', path);
          }
        },
      });
    }
    return { entries, unsafe };
  } catch (error) {
    // Reading past the end of the file.
    throw error instanceof PackError ? error : corrupted();
  }
}

async function openRar(bytes: Uint8Array<ArrayBuffer>, budget: Budget, unrar: Unrar): Promise<Opened> {
  const unsafe: string[] = [];
  const entries = await unrar(bytes, (raw, size) => {
    spend(budget, size);
    const path = safePath(raw);
    if (!path) unsafe.push(raw);
    return Boolean(path) && !clutter(path!);
  });
  return { entries: entries.map((entry) => ({ ...entry, path: safePath(entry.path)! })), unsafe };
}

export async function openArchive(bytes: Uint8Array<ArrayBuffer>, budget: Budget, unrar: Unrar): Promise<Opened> {
  const kind = archiveKind(bytes);
  if (kind === 'zip') return openZip(bytes, budget);
  if (kind === 'rar') return openRar(bytes, budget, unrar);
  throw new PackError(kind === '7z' ? 'sevenZip' : 'notArchive');
}
