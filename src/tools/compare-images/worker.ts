/// <reference lib="webworker" />
/** Pixel difference of two same-size RGBA buffers, off the main thread. */
import { expose } from '../../kit/worker-side';
import { diffPixels } from './logic';

export interface DiffJob { a: ArrayBuffer; b: ArrayBuffer; w: number; h: number; tolerance: number }
export interface DiffOut { changed: number; total: number; maxDelta: number; image: ArrayBuffer }

expose<DiffJob, DiffOut>((job) => {
  const r = diffPixels(new Uint8ClampedArray(job.a), new Uint8ClampedArray(job.b), job.w, job.h, job.tolerance);
  return { changed: r.changed, total: r.total, maxDelta: r.maxDelta, image: r.image.buffer as ArrayBuffer };
}, (o) => [o.image]);
