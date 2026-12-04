import { expose } from '../../kit/worker-side';
import type { PDFImage } from 'pdf-lib';
import { loadPdf, savePdf, outBuffer, pdfLib, winAnsi } from '../merge-pdf/shared/load';
import { drawImageAt, drawTextAt, visualPageSize } from '../merge-pdf/shared/stamp';
import { toBottomLeft } from './logic';

interface Input {
  bytes: ArrayBuffer; name: string;
  sigs: { id: string; png: ArrayBuffer }[];
  places: { sig: string; page: number; x: number; y: number; w: number; h: number; date?: string }[];
}

expose<Input, ArrayBuffer>(async (input, progress) => {
  const { StandardFonts, rgb } = await pdfLib();
  const doc = await loadPdf(input.bytes, input.name);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const imgs = new Map<string, PDFImage>();
  for (const s of input.sigs) imgs.set(s.id, await doc.embedPng(s.png));
  const pages = doc.getPages();
  for (let i = 0; i < input.places.length; i++) {
    const p = input.places[i];
    const page = pages[p.page - 1];
    const img = imgs.get(p.sig);
    if (!page || !img) continue;
    const [, H] = visualPageSize(page);
    const r = toBottomLeft(H, p);
    await drawImageAt(page, img, r.x, r.y, r.w, r.h);
    if (p.date) {
      const size = Math.max(7, Math.min(12, r.h * 0.22));
      await drawTextAt(page, winAnsi(p.date, font), r.x, Math.max(2, r.y - size - 2), { font, size, color: rgb(0.1, 0.1, 0.15) });
    }
    progress((i + 1) / input.places.length * 0.8, 'Placing signatures');
  }
  return outBuffer(await savePdf(doc));
}, (b) => [b]);
