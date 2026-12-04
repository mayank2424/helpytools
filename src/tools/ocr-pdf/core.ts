/** Adds an invisible text layer (from OCR words) on top of the original pages with pdf-lib (worker, and Node for tests). */
import { loadPdf, savePdf, pdfLib, winAnsi } from '../merge-pdf/shared/load';
import { invert, wordMatrix, type OcrPage } from './logic';

export async function addTextLayer(bytes: ArrayBuffer | Uint8Array, name: string, pages: OcrPage[], progress?: (p: number, label: string) => void): Promise<Uint8Array> {
  const { StandardFonts, beginText, endText, setFontAndSize, setTextRenderingMode, TextRenderingMode, setTextMatrix, showText, pushGraphicsState, popGraphicsState } = await pdfLib();
  const doc = await loadPdf(bytes, name);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const all = doc.getPages();
  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    const page = all[p.index];
    if (!page || !p.words.length) continue;
    // Keep the original drawing state from leaking into the new text: wrap the old content in q ... Q.
    const c = doc.context;
    page.node.wrapContentStreams(c.register(c.stream('q\n')), c.register(c.stream('\nQ\n')));
    const key = page.node.newFontDictionary('FnOcr', font.ref);
    const toPdf = invert(p.transform);
    const ops = [pushGraphicsState(), beginText(), setFontAndSize(key, 1), setTextRenderingMode(TextRenderingMode.Invisible)];
    for (const w of p.words) {
      const text = winAnsi(w.t, font).trim();
      if (!text) continue;
      const m = wordMatrix(w, toPdf, font.widthOfTextAtSize(text, 1));
      if (!m.every(Number.isFinite)) continue;
      ops.push(setTextMatrix(...m), showText(font.encodeText(`${text} `)));
    }
    ops.push(endText(), popGraphicsState());
    page.pushOperators(...ops);
    progress?.((i + 1) / pages.length, `Writing text layer, page ${p.index + 1}`);
  }
  doc.setProducer('helpytools.site (Tesseract OCR)');
  return savePdf(doc);
}
