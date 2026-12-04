import { expose } from '../../kit/worker-side';
import { loadMupdf } from '../merge-pdf/shared/mupdf-worker';
import { compressPass, type PassResult } from './core';
import { LADDER, lightestFit, type Level } from './logic';

export interface Input {
  wasm: ArrayBuffer;
  file: { name: string; bytes: ArrayBuffer };
  /** A fixed level, or a target size in bytes (then the ladder is searched). */
  level?: Level;
  target?: number;
}

export interface Output {
  /** Null when nothing smaller than the original came out. */
  bytes: ArrayBuffer | null;
  before: number;
  after: number;
  level: Level;
  images: number;
  rewritten: number;
  reachedTarget: boolean;
}

expose<Input, Output>(async (input, progress) => {
  const m = await loadMupdf(input.wasm);
  const src = new Uint8Array(input.file.bytes);
  const before = src.length;
  const name = input.file.name;
  let best: { r: PassResult; level: Level } | null = null;
  let reached = false;
  if (input.level) {
    progress(0.1, `Compressing ${name}`);
    best = { r: compressPass(m, src, name, input.level), level: input.level };
    reached = true;
  } else {
    const target = input.target || 0;
    const tried = new Map<number, PassResult>();
    let steps = 0;
    const at = (i: number) => {
      if (!tried.has(i)) {
        progress(Math.min(0.95, ++steps / 4), `Trying quality ${LADDER[i].quality} for ${name}`);
        tried.set(i, compressPass(m, src, name, LADDER[i]));
      }
      return tried.get(i)!;
    };
    const idx = await lightestFit(LADDER.length, async (i) => at(i).bytes.length <= target);
    if (idx >= 0) { best = { r: at(idx), level: LADDER[idx] }; reached = true; }
    else {
      // Even the strongest step missed the target: keep the smallest result seen.
      const last = LADDER.length - 1;
      at(last);
      for (const [i, r] of tried) if (!best || r.bytes.length < best.r.bytes.length) best = { r, level: LADDER[i] };
    }
  }
  const r = best!.r;
  const smaller = r.bytes.length < before;
  progress(1, `Finished ${name}`);
  return {
    bytes: smaller ? (r.bytes.buffer.slice(r.bytes.byteOffset, r.bytes.byteOffset + r.bytes.byteLength) as ArrayBuffer) : null,
    before, after: r.bytes.length, level: best!.level, images: r.images, rewritten: r.rewritten, reachedTarget: reached && smaller,
  };
}, (o) => (o.bytes ? [o.bytes] : []));
