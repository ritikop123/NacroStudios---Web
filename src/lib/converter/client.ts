import type { Analysis, Emoji, Preview, Problem, Row, Shown } from './types';
import type { Answer, Built, Request } from './worker';

export class ConverterError extends Error {
  constructor(readonly problem: Problem | 'crashed', readonly detail: string) { super(problem); }
}
type Ask = Request extends infer Each ? Each extends Request ? Omit<Each, 'id'> : never : never;

/** The page's side of the worker. Each pack gets a worker of its own, and closing it frees the pack's memory. */
export class Converter {
  private worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  private waiting = new Map<number, { resolve: (value: never) => void; reject: (error: ConverterError) => void }>();
  private last = 0;

  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      const waiting = this.waiting.get(data.id);
      this.waiting.delete(data.id);
      if ('value' in data) waiting?.resolve(data.value as never);
      else waiting?.reject(new ConverterError(data.problem, data.detail));
    };
    this.worker.onerror = () => {
      for (const { reject } of this.waiting.values()) reject(new ConverterError('crashed', ''));
      this.waiting.clear();
    };
  }

  private ask<T>(request: Ask) {
    const id = this.last += 1;
    return new Promise<T>((resolve, reject) => {
      this.waiting.set(id, { resolve, reject });
      this.worker.postMessage({ ...request, id });
    });
  }
  open(file: File) { return this.ask<Analysis>({ do: 'open', file }); }
  preview(key: number, shown: Shown) { return this.ask<Preview>({ do: 'preview', key, shown }); }
  build(rows: Row[], emojis: Emoji[], name: string) { return this.ask<Built>({ do: 'build', rows, emojis, name }); }
  close() { this.worker.terminate(); }
}
