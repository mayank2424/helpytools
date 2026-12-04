import { expose } from '../../kit/worker-side';
import { loadPdf, savePdf, outBuffer, pdfLib, winAnsi } from '../merge-pdf/shared/load';
import { drawAnchoredText } from '../merge-pdf/shared/stamp';
import type { Anchor } from '../merge-pdf/shared/geometry';
import { numberPlan, type NumberFormat } from './logic';

interface Input { files: { name: string; bytes: ArrayBuffer }[]; fmt: NumberFormat; anchor: Anchor; start: number; skipFirst: boolean; size: number; margin: number }

expose<Input, ArrayBuffer[]>(async (input, progress) => {
  const { StandardFonts, rgb } = await pdfLib();
  const out: ArrayBuffer[] = [];
  for (let f = 0; f < input.files.length; f++) {
    const doc = await loadPdf(input.files[f].bytes, input.files[f].name);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const pages = doc.getPages();
    const plan = numberPlan(pages.length, input.fmt, input.start, input.skipFirst);
    for (let i = 0; i < pages.length; i++) {
      const label = plan[i];
      if (label) await drawAnchoredText(pages[i], winAnsi(label, font), { anchor: input.anchor, font, size: input.size, margin: input.margin, color: rgb(0.1, 0.1, 0.1) });
    }
    out.push(outBuffer(await savePdf(doc)));
    progress((f + 1) / input.files.length, `Numbered ${input.files[f].name}`);
  }
  return out;
}, (o) => o);
