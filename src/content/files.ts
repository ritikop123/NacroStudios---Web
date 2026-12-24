// What the browser and the server both need to know about the files customers download.

/** Files travel and are stored in pieces of this many bytes: Cloudflare's free plan gives one request little time. */
export const PART = 500_000;
/** The largest file, in bytes. The same limits are in database/migrations/007_downloads.sql. */
export const MOST = 500_000_000;

export const partsOf = (size: number) => Math.ceil(size / PART);
/** How long one piece must be: all are full except the last. */
export const partLength = (size: number, part: number) => Math.min(PART, size - part * PART);

/** Such as 1.4 MB. */
export const fileSize = (bytes: number) => (bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(bytes < 100_000_000 ? 1 : 0)} MB`);

/** One version of a product, as customers see it. */
export type Release = { id: string; version: string; notes: string; at: Date };
/** With the file behind it, for the people who may download it. */
export type FileRelease = Release & { file: string; size: number };

export const updates = {
  title: 'Updates',
  latest: 'Latest',
  older: 'Older versions',
  first: 'First release.',
  download: 'Download',
  busy: (percent: number) => `Downloading ${percent}%`,
  downloads: 'Your downloads',
  empty: 'Files you can download show up here once you get a product.',
  soon: 'The file isn’t up yet. It will appear here.',
  ready: 'Update available',
  have: (version: string) => `You last downloaded ${version}.`,
  current: 'You have the latest version.',
  fresh: 'What’s new',
};
