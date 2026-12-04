import { Zip, ZipDeflate, ZipPassThrough } from 'fflate';
import { expose } from '../../kit/worker-side';

export interface ZipInput { entries: { path: string; data: ArrayBuffer; mtime: number; store: boolean }[]; level: number }

expose<ZipInput, Uint8Array>((input, progress) => {
  const chunks: Uint8Array[] = [];
  let failed: Error | null = null;
  const zip = new Zip((err, chunk) => { if (err) failed = err; else chunks.push(chunk); });
  const total = input.entries.reduce((n, e) => n + e.data.byteLength, 0) || 1;
  let done = 0;
  const level = Math.max(0, Math.min(9, Math.round(input.level))) as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  for (const e of input.entries) {
    const f = level === 0 || e.store ? new ZipPassThrough(e.path) : new ZipDeflate(e.path, { level });
    f.mtime = e.mtime;
    zip.add(f);
    const data = new Uint8Array(e.data);
    const step = 1 << 20;
    if (!data.length) f.push(data, true);
    for (let o = 0; o < data.length; o += step) {
      f.push(data.subarray(o, Math.min(data.length, o + step)), o + step >= data.length);
      done += Math.min(step, data.length - o);
      progress(done / total, `Zipping ${e.path}`);
    }
    if (failed) throw failed;
  }
  zip.end();
  if (failed) throw failed;
  const size = chunks.reduce((n, c) => n + c.length, 0);
  const out = new Uint8Array(size);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}, (out) => [out.buffer as ArrayBuffer]);
