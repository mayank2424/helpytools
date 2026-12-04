import { expose } from '../../kit/worker-side';
import { loadMupdf } from '../merge-pdf/shared/mupdf-worker';
import { protect } from './core';
import type { Method } from './logic';

export interface Input { wasm: ArrayBuffer; files: { name: string; bytes: ArrayBuffer }[]; method: Method; open: string; owner: string; permissions: number }

expose<Input, ArrayBuffer[]>(async (input, progress) => {
  const m = await loadMupdf(input.wasm);
  const out: ArrayBuffer[] = [];
  for (let i = 0; i < input.files.length; i++) {
    const f = input.files[i];
    progress(i / input.files.length, `Encrypting ${f.name}`);
    const b = protect(m, new Uint8Array(f.bytes), f.name, input);
    out.push(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
  }
  return out;
}, (o) => o);
