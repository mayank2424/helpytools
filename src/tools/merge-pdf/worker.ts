import { expose } from '../../kit/worker-side';
import { loadPdf, newPdf, savePdf, outBuffer } from './shared/load';

interface Input { files: { name: string; bytes: ArrayBuffer; pages: number[] }[] }

expose<Input, ArrayBuffer>(async ({ files }, progress) => {
  const out = await newPdf();
  const total = files.reduce((n, f) => n + f.pages.length, 0);
  let done = 0;
  for (const f of files) {
    const src = await loadPdf(f.bytes, f.name);
    const copied = await out.copyPages(src, f.pages.map((p) => p - 1));
    for (const p of copied) { out.addPage(p); done++; }
    progress(done / total * 0.9, `Adding ${f.name}`);
  }
  progress(0.95, 'Writing PDF');
  return outBuffer(await savePdf(out));
}, (b) => [b]);
