import { expose } from '../../kit/worker-side';
import { loadPdf, savePdf, outBuffer, pdfLib } from '../merge-pdf/shared/load';
import { splitKeywords } from './logic';

type Input =
  | { op: 'read'; bytes: ArrayBuffer; name: string }
  | { op: 'write'; bytes: ArrayBuffer; name: string; values: { title: string; author: string; subject: string; keywords: string; creator: string; producer: string; created: number | null; modified: number | null } }
  | { op: 'strip'; bytes: ArrayBuffer; name: string };

expose<Input, unknown>(async (input) => {
  const { PDFName } = await pdfLib();
  const doc = await loadPdf(input.bytes, input.name);
  if (input.op === 'read') {
    const hasXmp = !!doc.catalog.get(PDFName.of('Metadata'));
    return {
      title: doc.getTitle() || '', author: doc.getAuthor() || '', subject: doc.getSubject() || '', keywords: doc.getKeywords() || '',
      creator: doc.getCreator() || '', producer: doc.getProducer() || '',
      created: doc.getCreationDate()?.getTime() ?? null, modified: doc.getModificationDate()?.getTime() ?? null,
      hasXmp, pages: doc.getPageCount(),
    };
  }
  doc.catalog.delete(PDFName.of('Metadata'));
  if (input.op === 'strip') {
    const info = doc.context.trailerInfo.Info;
    if (info) { const ref = info; doc.context.trailerInfo.Info = undefined; try { doc.context.delete(ref as never); } catch { /* not indirect */ } }
  } else {
    const v = input.values;
    doc.setTitle(v.title); doc.setAuthor(v.author); doc.setSubject(v.subject); doc.setKeywords(splitKeywords(v.keywords));
    doc.setCreator(v.creator); doc.setProducer(v.producer);
    if (v.created) doc.setCreationDate(new Date(v.created));
    if (v.modified) doc.setModificationDate(new Date(v.modified));
  }
  return outBuffer(await savePdf(doc));
}, (o) => (o instanceof ArrayBuffer ? [o] : []));
