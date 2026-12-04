/** Worker-side: build a new PDF from pages of one source, with extra rotation and blank pages (page 0). */
import { loadPdf, newPdf, savePdf, pdfLib } from './load';
import { normRotation } from './geometry';

export interface AssembleInput { bytes: ArrayBuffer; name: string; items: { page: number; rotation?: number }[] }

export async function assemble(input: AssembleInput, progress: (p: number, label?: string) => void): Promise<Uint8Array> {
  const { degrees } = await pdfLib();
  const src = await loadPdf(input.bytes, input.name);
  const out = await newPdf();
  const title = src.getTitle();
  if (title) out.setTitle(title);
  const author = src.getAuthor();
  if (author) out.setAuthor(author);
  // Copy each source page once per use (pdf-lib pages can only be added once).
  const first = src.getPage(0);
  let lastSize: [number, number] = [first.getWidth(), first.getHeight()];
  let n = 0;
  for (const it of input.items) {
    if (it.page <= 0) {
      const p = out.addPage(lastSize);
      if (it.rotation) p.setRotation(degrees(normRotation(it.rotation)));
    } else {
      const [p] = await out.copyPages(src, [it.page - 1]);
      out.addPage(p);
      const base = src.getPage(it.page - 1);
      lastSize = [base.getWidth(), base.getHeight()];
      if (it.rotation) p.setRotation(degrees(normRotation(base.getRotation().angle + it.rotation)));
    }
    n++;
    if (n % 10 === 0) progress(0.1 + 0.8 * (n / input.items.length), 'Building pages');
  }
  progress(0.95, 'Writing PDF');
  return await savePdf(out);
}
