/** Output naming for extracted pages. Pure logic. */
import { formatRanges } from '../merge-pdf/shared/ranges';

export function extractName(name: string, pages: number[]): string {
  const base = name.replace(/\.pdf$/i, '');
  const r = formatRanges(pages);
  return r.length <= 20 ? `${base}-pages-${r.replace(/,/g, '_')}.pdf` : `${base}-extract.pdf`;
}
