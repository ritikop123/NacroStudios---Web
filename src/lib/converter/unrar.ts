import { createExtractorFromData, UnrarError } from 'node-unrar-js/esm/index.esm.js';
import type { Entry, Unrar } from './archive';
import { PackError } from './types';

/** `wasm` is the program inside node-unrar-js that does the unpacking. Loaded only for packs that contain a RAR. */
export const makeUnrar = (wasm: () => Promise<ArrayBuffer>): Unrar => async (bytes, take) => {
  try {
    const extractor = await createExtractorFromData({ wasmBinary: await wasm(), data: bytes.slice().buffer });
    const wanted = new Set<string>();
    for (const { name, unpSize, flags } of extractor.getFileList().fileHeaders) {
      const taken = take(name, unpSize);
      if (flags.encrypted) throw new PackError('encrypted');
      if (taken && !flags.directory) wanted.add(name);
    }
    const entries: Entry[] = [];
    for (const { fileHeader, extraction } of extractor.extract({ files: ({ name }) => wanted.has(name) }).files) {
      if (extraction) entries.push({ path: fileHeader.name, size: extraction.length, read: () => extraction as Uint8Array<ArrayBuffer> });
    }
    return entries;
  } catch (error) {
    if (error instanceof UnrarError) throw new PackError(/PASSWORD/.test(error.reason) ? 'encrypted' : 'corrupted');
    throw error;
  }
};
