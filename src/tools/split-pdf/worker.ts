import { expose } from '../../kit/worker-side';
import type { PDFDocument } from 'pdf-lib';
import { loadPdf, newPdf, savePdf, outBuffer } from '../merge-pdf/shared/load';

interface Input { bytes: ArrayBuffer; name: string; groups?: number[][]; maxBytes?: number }
interface Output { parts: { pages: number[]; bytes: ArrayBuffer }[] }

async function build(src: PDFDocument, pages: number[]): Promise<Uint8Array> {
  const out = await newPdf();
  const t = src.getTitle();
  if (t) out.setTitle(t);
  const copied = await out.copyPages(src, pages.map((p) => p - 1));
  copied.forEach((p) => out.addPage(p));
  return await savePdf(out);
}

expose<Input, Output>(async (input, progress) => {
  const src = await loadPdf(input.bytes, input.name);
  const total = src.getPageCount();
  const parts: Output['parts'] = [];
  if (input.maxBytes) {
    // Grow each part page by page; when it goes over the limit, close it without the last page.
    let cur: number[] = [];
    let last: Uint8Array | null = null;
    for (let p = 1; p <= total; p++) {
      const trial = [...cur, p];
      const bytes = await build(src, trial);
      if (bytes.length > input.maxBytes && cur.length) {
        parts.push({ pages: cur, bytes: outBuffer(last!) });
        cur = [p];
        last = await build(src, cur);
      } else { cur = trial; last = bytes; }
      progress(p / total, `Page ${p} of ${total}`);
    }
    if (cur.length) parts.push({ pages: cur, bytes: outBuffer(last!) });
  } else {
    const groups = input.groups || [];
    for (let i = 0; i < groups.length; i++) {
      parts.push({ pages: groups[i], bytes: outBuffer(await build(src, groups[i])) });
      progress((i + 1) / groups.length, `Part ${i + 1} of ${groups.length}`);
    }
  }
  return { parts };
}, (o) => o.parts.map((p) => p.bytes));
