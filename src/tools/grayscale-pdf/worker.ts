import { expose } from '../../kit/worker-side';
import { loadMupdf } from '../merge-pdf/shared/mupdf-worker';
import { grayscale } from './core';

export interface Input { wasm: ArrayBuffer; name: string; bytes: ArrayBuffer; mode: 'vector' | 'raster'; dpi: number }
export interface Output { bytes: ArrayBuffer; pages: number; rasterised: number; shadings: number }

expose<Input, Output>(async (input, progress) => {
  const m = await loadMupdf(input.wasm);
  const r = grayscale(m, new Uint8Array(input.bytes), input.name, { mode: input.mode, dpi: input.dpi }, (p, label) => progress(p, `${input.name}: ${label}`));
  return { ...r, bytes: r.bytes.buffer.slice(r.bytes.byteOffset, r.bytes.byteOffset + r.bytes.byteLength) as ArrayBuffer };
}, (o) => [o.bytes]);
