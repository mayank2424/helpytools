import { expose } from '../../kit/worker-side';
import { loadPdf, savePdf, outBuffer, pdfLib, winAnsi, hexColor } from '../merge-pdf/shared/load';
import { drawAnchoredText } from '../merge-pdf/shared/stamp';
import { fillTokens, type Slot } from './logic';

interface Input { files: { name: string; bytes: ArrayBuffer }[]; texts: Partial<Record<Slot, string>>; size: number; margin: number; color: string; skipFirst: boolean; start: number; date: string }

expose<Input, ArrayBuffer[]>(async (input, progress) => {
  const { StandardFonts, rgb } = await pdfLib();
  const out: ArrayBuffer[] = [];
  const [r, g, b] = hexColor(input.color);
  for (let f = 0; f < input.files.length; f++) {
    const doc = await loadPdf(input.files[f].bytes, input.files[f].name);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const pages = doc.getPages();
    const numbered = input.skipFirst ? pages.length - 1 : pages.length;
    const file = input.files[f].name.replace(/\.pdf$/i, '');
    const title = doc.getTitle() || '';
    for (let i = 0; i < pages.length; i++) {
      if (input.skipFirst && i === 0) continue;
      const vars = { page: input.start + i - (input.skipFirst ? 1 : 0), total: input.start + numbered - 1, date: input.date, file, title };
      for (const [slot, tpl] of Object.entries(input.texts) as [Slot, string][]) {
        if (!tpl || !tpl.trim()) continue;
        await drawAnchoredText(pages[i], winAnsi(fillTokens(tpl, vars), font), { anchor: slot, font, size: input.size, margin: input.margin, color: rgb(r, g, b) });
      }
    }
    out.push(outBuffer(await savePdf(doc)));
    progress((f + 1) / input.files.length, `Stamped ${input.files[f].name}`);
  }
  return out;
}, (o) => o);
