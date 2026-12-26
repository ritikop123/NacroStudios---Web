import { Zip, ZipDeflate, ZipPassThrough } from 'fflate';

export type ZipFile = { path: string; read: () => Uint8Array<ArrayBuffer> };

/** Writes a zip one file at a time, so only one of them is unpacked in memory at once. */
export function writeZip(files: ZipFile[]) {
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const zip = new Zip((error, part) => {
    if (error) throw error;
    parts.push(part as Uint8Array<ArrayBuffer>);
  });
  for (const { path, read } of files) {
    // Pictures and sounds are compressed already.
    const file = /\.(png|ogg|gif)$/i.test(path) ? new ZipPassThrough(path) : new ZipDeflate(path, { level: 6 });
    zip.add(file);
    file.push(read(), true);
  }
  zip.end();
  return parts;
}
