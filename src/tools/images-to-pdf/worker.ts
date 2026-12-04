import { expose } from '../../kit/worker-side';
import { newPdf, savePdf, outBuffer } from '../merge-pdf/shared/load';
import { layoutImage, type PageSize, type Orientation } from './logic';

interface Input { images: { name: string; bytes: ArrayBuffer; kind: 'jpg' | 'png' }[]; size: PageSize; orient: Orientation; margin: number }

expose<Input, ArrayBuffer>(async (input, progress) => {
  const doc = await newPdf();
  for (let i = 0; i < input.images.length; i++) {
    const im = input.images[i];
    let img;
    try { img = im.kind === 'jpg' ? await doc.embedJpg(im.bytes) : await doc.embedPng(im.bytes); }
    catch { throw new Error(`${im.name} could not be read as an image. It may be damaged.`); }
    const l = layoutImage(img.width, img.height, input.size, input.orient, input.margin);
    const page = doc.addPage(l.page);
    page.drawImage(img, { x: l.x, y: l.y, width: l.w, height: l.h });
    progress((i + 1) / input.images.length * 0.9, `Image ${i + 1} of ${input.images.length}`);
  }
  return outBuffer(await savePdf(doc));
}, (b) => [b]);
