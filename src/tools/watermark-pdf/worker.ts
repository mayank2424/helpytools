import { expose } from '../../kit/worker-side';
import type { PDFImage } from 'pdf-lib';
import { loadPdf, savePdf, outBuffer, pdfLib, winAnsi, hexColor } from '../merge-pdf/shared/load';
import { drawTextAt, drawImageAt, visualPageSize } from '../merge-pdf/shared/stamp';
import { parseRanges } from '../merge-pdf/shared/ranges';
import { centredOrigin, tileCentres } from './logic';

interface Input {
  files: { name: string; bytes: ArrayBuffer }[];
  kind: 'text' | 'image';
  text: string; size: number; color: string;
  image?: { bytes: ArrayBuffer; png: boolean }; scale: number;
  opacity: number; angle: number; tile: boolean; pages: string;
}

expose<Input, ArrayBuffer[]>(async (input, progress) => {
  const { StandardFonts, rgb } = await pdfLib();
  const out: ArrayBuffer[] = [];
  const [r, g, b] = hexColor(input.color);
  for (let f = 0; f < input.files.length; f++) {
    const doc = await loadPdf(input.files[f].bytes, input.files[f].name);
    const font = await doc.embedFont(StandardFonts.HelveticaBold);
    let img: PDFImage | null = null;
    if (input.kind === 'image' && input.image) {
      try { img = input.image.png ? await doc.embedPng(input.image.bytes.slice(0)) : await doc.embedJpg(input.image.bytes.slice(0)); }
      catch { throw new Error('The watermark image could not be read. Use a PNG or JPG file.'); }
    }
    const pages = doc.getPages();
    let which = pages.map((_, i) => i + 1);
    if (input.pages.trim()) {
      const p = parseRanges(input.pages, pages.length, { unique: true });
      if (p.error) throw new Error(`${input.files[f].name}: ${p.error}`);
      which = p.pages;
    }
    const text = winAnsi(input.text, font);
    for (const n of which) {
      const page = pages[n - 1];
      const [W, H] = visualPageSize(page);
      let w: number, hgt: number;
      if (img) { w = W * input.scale; hgt = (w * img.height) / img.width; }
      else { w = font.widthOfTextAtSize(text, input.size); hgt = input.size * 0.72; }
      const t = (input.angle * Math.PI) / 180;
      const bw = Math.abs(w * Math.cos(t)) + Math.abs(hgt * Math.sin(t));
      const bh = Math.abs(w * Math.sin(t)) + Math.abs(hgt * Math.cos(t));
      const centres: [number, number][] = input.tile ? tileCentres(W, H, bw + Math.max(40, hgt * 2), bh + Math.max(40, hgt * 2)) : [[W / 2, H / 2]];
      for (const [cx, cy] of centres) {
        const [ox, oy] = centredOrigin(cx, cy, w, hgt, input.angle);
        if (img) await drawImageAt(page, img, ox, oy, w, hgt, { opacity: input.opacity, angle: input.angle });
        else await drawTextAt(page, text, ox, oy, { font, size: input.size, color: rgb(r, g, b), opacity: input.opacity, angle: input.angle });
      }
    }
    out.push(outBuffer(await savePdf(doc)));
    progress((f + 1) / input.files.length, `Watermarked ${input.files[f].name}`);
  }
  return out;
}, (o) => o);
