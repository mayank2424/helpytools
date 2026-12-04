/**
 * Page side of a long-lived model worker. The model loads once (behind an engine gate) and stays in memory for
 * later runs. Cancel ends the worker; the next run starts a fresh one, which reads the model from the browser cache.
 * Shared by transcribe-audio, auto-captions, remove-background and upscale-image.
 */
import { JobAborted } from '../../kit/job';

type Msg =
  | { type: 'progress'; p: number; label?: string }
  | { type: 'partial'; data: unknown }
  | { type: 'ready' }
  | { type: 'done'; result: unknown }
  | { type: 'error'; message: string };

export interface RunOptions {
  signal?: AbortSignal;
  onProgress?(p: number, label?: string): void;
  onPartial?(data: unknown): void;
  transfer?: Transferable[];
}

export class ModelWorker<I, O> {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private listener: ((m: Msg) => void) | null = null;
  private fail: ((e: Error) => void) | null = null;

  constructor(private make: () => Worker) {}

  private spawn(): Worker {
    const w = this.make();
    w.onmessage = (ev: MessageEvent<Msg>) => this.listener?.(ev.data);
    w.onerror = (ev) => { ev.preventDefault?.(); this.fail?.(new Error(ev.message || 'The model stopped unexpectedly.')); this.stop(); };
    this.worker = w;
    return w;
  }

  /** Load the model (downloading it the first time). Safe to call more than once. */
  load(onProgress?: (p: number, label?: string) => void): Promise<void> {
    if (this.ready) return this.ready;
    const w = this.worker || this.spawn();
    this.ready = new Promise<void>((resolve, reject) => {
      this.fail = reject;
      this.listener = (m) => {
        if (m.type === 'progress') onProgress?.(m.p, m.label);
        else if (m.type === 'ready') { this.listener = null; this.fail = null; resolve(); }
        else if (m.type === 'error') { this.listener = null; this.fail = null; reject(new Error(m.message)); }
      };
      w.postMessage({ type: 'load' });
    });
    this.ready.catch(() => this.stop());
    return this.ready;
  }

  get loaded(): boolean { return !!this.worker && !!this.ready; }

  /** Run one job. Aborting the signal ends the worker. */
  async run(input: I, opts: RunOptions = {}): Promise<O> {
    if (opts.signal?.aborted) throw new JobAborted();
    await this.load((p, label) => opts.onProgress?.(p, label || 'Loading the model'));
    const w = this.worker!;
    return new Promise<O>((resolve, reject) => {
      const onAbort = () => { this.stop(); reject(new JobAborted()); };
      opts.signal?.addEventListener('abort', onAbort, { once: true });
      const finish = () => { opts.signal?.removeEventListener('abort', onAbort); this.listener = null; this.fail = null; };
      this.fail = (e) => { finish(); reject(e); };
      this.listener = (m) => {
        if (m.type === 'progress') opts.onProgress?.(m.p, m.label);
        else if (m.type === 'partial') opts.onPartial?.(m.data);
        else if (m.type === 'done') { finish(); resolve(m.result as O); }
        else if (m.type === 'error') { finish(); reject(new Error(m.message)); }
      };
      w.postMessage({ type: 'run', input }, opts.transfer || []);
    });
  }

  /** End the worker and free the model's memory. */
  stop() {
    this.worker?.terminate();
    this.worker = null;
    this.ready = null;
  }
}
