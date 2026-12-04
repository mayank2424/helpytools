/**
 * Run heavy work in a Web Worker so the page never freezes.
 *
 * Worker side: `expose(async (input, progress) => result)` from `kit/worker-side`.
 * Page side:   `await runJob(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), input, opts)`.
 */

export interface JobOptions {
  onProgress?(p: number, label?: string): void;
  signal?: AbortSignal;
  transfer?: Transferable[];
}

export type WorkerMessage =
  | { type: 'progress'; p: number; label?: string }
  | { type: 'done'; result: unknown }
  | { type: 'error'; message: string };

export class JobAborted extends Error {
  constructor() { super('Cancelled'); this.name = 'JobAborted'; }
}

export function runJob<T>(makeWorker: () => Worker, input: unknown, opts: JobOptions = {}): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (opts.signal?.aborted) return reject(new JobAborted());
    let worker: Worker;
    try { worker = makeWorker(); } catch (e) { return reject(e); }
    const cleanup = () => { worker.terminate(); opts.signal?.removeEventListener('abort', onAbort); };
    const onAbort = () => { cleanup(); reject(new JobAborted()); };
    opts.signal?.addEventListener('abort', onAbort);
    worker.onmessage = (ev: MessageEvent<WorkerMessage>) => {
      const m = ev.data;
      if (m.type === 'progress') opts.onProgress?.(m.p, m.label);
      else if (m.type === 'done') { cleanup(); resolve(m.result as T); }
      else if (m.type === 'error') { cleanup(); reject(new Error(m.message)); }
    };
    worker.onerror = (ev) => { cleanup(); reject(new Error(ev.message || 'The worker stopped unexpectedly.')); };
    worker.postMessage(input, opts.transfer || []);
  });
}

/** True when an error is a user cancel, so tools can stay quiet. */
export const isAbort = (e: unknown) => e instanceof JobAborted || (e instanceof DOMException && e.name === 'AbortError');
