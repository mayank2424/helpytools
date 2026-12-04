import { expose } from '../../kit/worker-side';
import { loadMupdf } from '../merge-pdf/shared/mupdf-worker';
import { findText, redact, type RedactOptions } from './core';
import type { Area } from './logic';

export type Input =
  | { op: 'find'; wasm: ArrayBuffer; name: string; bytes: ArrayBuffer; query: string; matchCase: boolean }
  | { op: 'redact'; wasm: ArrayBuffer; name: string; bytes: ArrayBuffer; areas: Area[]; options: RedactOptions };

export type FindOutput = { hits: Area[]; capped: boolean };
export type RedactOutput = { bytes: ArrayBuffer; pages: number; areas: number; leftovers: number; stillFound: string[] };

expose<Input, FindOutput | RedactOutput>(async (input) => {
  const m = await loadMupdf(input.wasm);
  const bytes = new Uint8Array(input.bytes);
  if (input.op === 'find') return findText(m, bytes, input.name, input.query, input.matchCase);
  const r = redact(m, bytes, input.name, input.areas, input.options);
  return { ...r, bytes: r.bytes.buffer.slice(r.bytes.byteOffset, r.bytes.byteOffset + r.bytes.byteLength) as ArrayBuffer };
}, (o) => ('bytes' in o ? [o.bytes] : []));
