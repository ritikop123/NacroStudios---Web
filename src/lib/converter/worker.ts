// Runs next to the page, so a big pack does not freeze it. Nothing here sends anything to a server: the only things it
// fetches are parts of this website.
import type { Project } from './project';
import { type Analysis, type Emoji, type First, PackError, type Preview, type Problem, type Report, type Row, type Shown } from './types';

export type Request =
  | { id: number; do: 'open'; file: File }
  | { id: number; do: 'preview'; key: number; shown: Shown }
  | { id: number; do: 'build'; rows: Row[]; emojis: Emoji[]; name: string };
export type Built = { blob: Blob; fileName: string; report: Report; first: First };
export type Answer = { id: number; value: Analysis | Preview | Built } | { id: number; problem: Problem | 'crashed'; detail: string };

let project: Project | undefined;

async function answer(request: Request): Promise<Analysis | Preview | Built> {
  if (request.do === 'open') {
    const { maxBytes } = await import('./archive');
    if (request.file.size > maxBytes) throw new PackError('tooBig');
    const [{ Project }, { makeUnrar }] = await Promise.all([import('./project'), import('./unrar')]);
    const unrar = makeUnrar(async () => (await fetch(new URL('node-unrar-js/esm/js/unrar.wasm', import.meta.url))).arrayBuffer());
    project = await Project.open(new Uint8Array(await request.file.arrayBuffer()), request.file.name, unrar);
    return project.analysis();
  }
  if (!project) throw new Error('No pack is open');
  if (request.do === 'preview') return project.preview(request.key, request.shown);
  const { parts, ...rest } = project.build(request.rows, request.name, request.emojis);
  return { ...rest, blob: new Blob(parts, { type: 'application/zip' }) };
}

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  let reply: Answer;
  try {
    reply = { id: data.id, value: await answer(data) };
  } catch (error) {
    reply = error instanceof PackError ? { id: data.id, problem: error.problem, detail: error.detail } : { id: data.id, problem: 'crashed', detail: '' };
  }
  self.postMessage(reply);
};
