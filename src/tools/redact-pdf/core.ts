/**
 * MuPDF side of redact-pdf (worker, and Node for tests). Real redaction: text under each area is deleted from the
 * page content, image pixels under it are blanked and covered line art is removed. Then the file is rewritten
 * without leftovers and checked.
 */
import { openMupdf } from '../merge-pdf/shared/mupdf-worker';
import { quadToArea, searchOptions, insideAny, type Area } from './logic';

type Mupdf = typeof import('mupdf');

export function findText(m: Mupdf, bytes: Uint8Array, name: string, query: string, matchCase: boolean): { hits: Area[]; capped: boolean } {
  const doc = openMupdf(m, bytes, name);
  const hits: Area[] = [];
  let capped = false;
  try {
    const n = doc.countPages();
    for (let i = 0; i < n; i++) {
      const found = doc.loadPage(i).search(query, searchOptions(matchCase));
      let quads = 0;
      for (const hit of found) for (const q of hit) { hits.push(quadToArea(i + 1, q)); quads++; }
      if (quads >= 500) capped = true;
    }
  } finally { doc.destroy?.(); }
  return { hits, capped };
}

export interface RedactOptions { black: boolean; stripMeta: boolean; queries: { text: string; matchCase: boolean }[] }
export interface RedactResult { bytes: Uint8Array; pages: number; areas: number; leftovers: number; stillFound: string[] }

/** Characters on `page` of `doc` whose centre falls inside an area. */
function charsInside(doc: InstanceType<Mupdf['PDFDocument']>, areas: Area[], page: number): number {
  let n = 0;
  doc.loadPage(page - 1).toStructuredText('preserve-whitespace').walk({
    onChar(c, _o, _f, _s, q) {
      if (!c.trim()) return;
      const cx = (q[0] + q[2] + q[4] + q[6]) / 4, cy = (q[1] + q[3] + q[5] + q[7]) / 4;
      if (insideAny(areas, page, cx, cy)) n++;
    },
  });
  return n;
}

export function redact(m: Mupdf, bytes: Uint8Array, name: string, areas: Area[], o: RedactOptions): RedactResult {
  if (!areas.length) throw new Error('Mark something to redact first: search for text or drag a box on a page.');
  const doc = openMupdf(m, bytes, name);
  let out: Uint8Array;
  const pages = [...new Set(areas.map((a) => a.page))].sort((a, b) => a - b);
  try {
    const total = doc.countPages();
    for (const p of pages) {
      if (p < 1 || p > total) continue;
      const page = doc.loadPage(p - 1);
      for (const a of areas.filter((x) => x.page === p)) {
        const annot = page.createAnnotation('Redact');
        annot.setRect([a.x, a.y, a.x + a.w, a.y + a.h]);
      }
      page.applyRedactions(o.black, m.PDFPage.REDACT_IMAGE_PIXELS, m.PDFPage.REDACT_LINE_ART_REMOVE_IF_COVERED, m.PDFPage.REDACT_TEXT_REMOVE);
    }
    if (o.stripMeta) {
      const trailer = doc.getTrailer();
      trailer.delete('Info');
      const root = trailer.get('Root');
      if (root.isDictionary()) root.delete('Metadata');
    }
    // A full rewrite (not an incremental save) with unused objects dropped, so the old page content is gone.
    out = doc.saveToBuffer('garbage=4,compress').asUint8Array().slice();
  } finally { doc.destroy?.(); }
  // Check the result: nothing readable under the areas, and searched words are gone.
  const check = new m.PDFDocument(out);
  try {
    let leftovers = 0;
    for (const p of pages) if (p <= check.countPages()) leftovers += charsInside(check, areas, p);
    const stillFound: string[] = [];
    for (const q of o.queries) {
      for (let i = 0; i < check.countPages(); i++) if (check.loadPage(i).search(q.text, searchOptions(q.matchCase)).length) { stillFound.push(q.text); break; }
    }
    return { bytes: out, pages: pages.length, areas: areas.length, leftovers, stillFound };
  } finally { check.destroy?.(); }
}
