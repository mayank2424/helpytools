import { expose } from '../../kit/worker-side';
import { loadMupdf } from '../merge-pdf/shared/mupdf-worker';
import { unlock } from './core';

export interface Input { wasm: ArrayBuffer; name: string; bytes: ArrayBuffer; password: string }
export interface Output { bytes: ArrayBuffer; kind: 'open' | 'limits' }

expose<Input, Output>(async (input) => {
  const m = await loadMupdf(input.wasm);
  const r = unlock(m, new Uint8Array(input.bytes), input.name, input.password);
  return { bytes: r.bytes.buffer.slice(r.bytes.byteOffset, r.bytes.byteOffset + r.bytes.byteLength) as ArrayBuffer, kind: r.kind };
}, (o) => [o.bytes]);
