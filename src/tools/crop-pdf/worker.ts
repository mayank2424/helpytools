import { expose } from '../../kit/worker-side';
import { loadPdf, savePdf, outBuffer, pageBox } from '../merge-pdf/shared/load';
import { visualRectToPage, visualSize } from '../merge-pdf/shared/geometry';
import { cropRect, type Margins } from './logic';

interface Input { bytes: ArrayBuffer; name: string; pages: number[]; margins: Margins }

expose<Input, ArrayBuffer>(async (input, progress) => {
  const doc = await loadPdf(input.bytes, input.name);
  const pages = doc.getPages();
  let done = 0;
  for (const n of input.pages) {
    const page = pages[n - 1];
    const { box, rot } = pageBox(page);
    const [W, H] = visualSize(box.width, box.height, rot);
    const r = cropRect(W, H, input.margins);
    if (!r) throw new Error(`The margins leave nothing of page ${n}. Use smaller margins.`);
    const p = visualRectToPage(rot, box, r);
    page.setCropBox(p.x, p.y, p.width, p.height);
    if (++done % 20 === 0) progress(done / input.pages.length * 0.9, 'Cropping');
  }
  return outBuffer(await savePdf(doc));
}, (b) => [b]);
