import type { Photo } from '@/content/blocks';

const LONGEST = 1920;

/** Shrinks a picture in the browser, then uploads it. */
export async function upload(file: File): Promise<Photo> {
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('This file can\'t be read as a picture. Use a PNG, JPG or WebP.'); });
  const scale = Math.min(1, LONGEST / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const paint = canvas.getContext('2d')!;
  paint.imageSmoothingQuality = 'high';
  paint.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // Safari can't write WebP and gives a PNG instead, which also keeps a see-through background.
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.92));
  if (!blob) throw new Error('This picture could not be prepared. Try a smaller one.');
  const answer = await fetch('/admin/pictures', { method: 'POST', body: blob }).catch(() => { throw new Error('The upload didn\'t go through. Check your connection and try again.'); });
  const { src, problem } = await answer.json().catch(() => ({})) as { src?: string; problem?: string };
  if (!src) throw new Error(problem ?? 'The upload didn\'t work. Reload the page and try again.');
  return { src, width: canvas.width, height: canvas.height };
}
