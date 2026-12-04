/** Page text through pdf.js, rebuilt into paragraphs (page side; parsing runs in pdf.js's worker). */
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { runsToLines, linesToParas, type Para, type Run } from '../../pdf-to-text/logic';

export async function pageParas(doc: PDFDocumentProxy, n: number): Promise<Para[]> {
  const page = await doc.getPage(n);
  const tc = await page.getTextContent();
  const runs: Run[] = [];
  for (const it of tc.items as { str?: string; transform?: number[]; width?: number; height?: number; hasEOL?: boolean }[]) {
    if (typeof it.str !== 'string' || !it.transform) continue;
    runs.push({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width || 0, h: it.height || Math.hypot(it.transform[2], it.transform[3]), eol: it.hasEOL });
  }
  page.cleanup();
  return linesToParas(runsToLines(runs));
}
