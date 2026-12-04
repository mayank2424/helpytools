// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as mupdf from 'mupdf';
import { quadToArea, searchOptions, insideAny, hitSummary, addUnique } from './logic';
import { findText, redact } from './core';

const fx = (n: string) => new Uint8Array(readFileSync(`tests/fixtures/pdf2/${n}`));

async function pdfjsText(bytes: Uint8Array): Promise<string> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: bytes.slice(), verbosity: 0 }).promise;
  let s = '';
  for (let i = 1; i <= doc.numPages; i++) s += (await (await doc.getPage(i)).getTextContent()).items.map((x) => ('str' in x ? x.str : '')).join(' ') + '\n';
  await doc.loadingTask.destroy();
  return s;
}

/** Every stream in the file, decompressed, as latin1 text, plus hex dumps (pdf-lib writes text as hex strings). */
function rawStreams(bytes: Uint8Array): string {
  const d = new mupdf.PDFDocument(bytes);
  let s = '';
  for (let i = 1; i < d.countObjects(); i++) {
    const ref = d.newIndirect(i);
    if (!ref.isStream()) continue;
    try { s += new TextDecoder('latin1').decode(ref.readStream().asUint8Array()); } catch { /* skip */ }
  }
  return s;
}
const hex = (t: string) => [...t].map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('').toUpperCase();

describe('redact-pdf logic', () => {
  it('turns quads into areas', () => {
    expect(quadToArea(2, [10, 20, 50, 20, 10, 32, 50, 32], 0)).toEqual({ page: 2, x: 10, y: 20, w: 40, h: 12 });
    expect(quadToArea(1, [10, 20, 50, 20, 10, 32, 50, 32], 1)).toEqual({ page: 1, x: 9, y: 19, w: 42, h: 14 });
  });
  it('knows case options, overlap and summaries', () => {
    expect(searchOptions(false)).toBe('ignore-case');
    expect(searchOptions(true)).toBe('');
    const a = [{ page: 1, x: 0, y: 0, w: 10, h: 10 }];
    expect(insideAny(a, 1, 5, 5)).toBe(true);
    expect(insideAny(a, 2, 5, 5)).toBe(false);
    expect(insideAny(a, 1, 11, 5)).toBe(false);
    expect(hitSummary([{ page: 1 }, { page: 1 }, { page: 3 }])).toBe('3 matches on 2 pages');
    expect(hitSummary([{ page: 1 }])).toBe('1 match on 1 page');
    expect(hitSummary([])).toBe('No matches.');
    expect(addUnique(a, [{ page: 1, x: 0.2, y: 0, w: 10, h: 10 }, { page: 2, x: 0, y: 0, w: 10, h: 10 }])).toHaveLength(2);
  });
});

describe('redact-pdf with MuPDF', () => {
  it('finds text ignoring case unless asked', () => {
    expect(findText(mupdf, fx('report.pdf'), 'report.pdf', 'falconridge', false).hits.map((h) => h.page)).toEqual([1, 3]);
    expect(findText(mupdf, fx('report.pdf'), 'report.pdf', 'FALCONRIDGE', true).hits.map((h) => h.page)).toEqual([1]);
  });

  it('removes the text for real: nothing can be extracted afterwards', async () => {
    const src = fx('report.pdf');
    expect(await pdfjsText(src)).toContain('FALCONRIDGE');
    const hits = [...findText(mupdf, src, 'report.pdf', 'falconridge', false).hits, ...findText(mupdf, src, 'report.pdf', '4111 2222 3333 4444', true).hits];
    const r = redact(mupdf, src, 'report.pdf', hits, { black: true, stripMeta: true, queries: [{ text: 'falconridge', matchCase: false }, { text: '4111', matchCase: true }] });
    expect(r.leftovers).toBe(0);
    expect(r.stillFound).toEqual([]);
    const text = await pdfjsText(r.bytes);
    expect(text).not.toMatch(/falconridge/i);
    expect(text).not.toContain('4111');
    expect(text).toContain('Codename');
    expect(text).toContain('starts in May.');
    const raw = rawStreams(r.bytes);
    expect(raw).not.toMatch(/FALCONRIDGE/i);
    expect(raw).not.toContain(hex('FALCONRIDGE'));
    expect(raw).not.toContain(hex('4111'));
    const out = new mupdf.PDFDocument(r.bytes);
    expect(out.getMetaData('info:Author') || '').toBe('');
    expect(out.loadPage(0).toStructuredText('').asText()).not.toMatch(/falconridge/i);
  });

  it('removes text under a drawn box', () => {
    // A box over the e-mail address line on page 1 (baseline 200 pt from the top).
    const area = { page: 1, x: 60, y: 186, w: 400, h: 18 };
    const r = redact(mupdf, fx('report.pdf'), 'report.pdf', [area], { black: false, stripMeta: false, queries: [] });
    expect(r.leftovers).toBe(0);
    const t = new mupdf.PDFDocument(r.bytes).loadPage(0).toStructuredText('').asText();
    expect(t).not.toContain('jane@example.com');
    expect(t).toContain('Account 4111');
  });

  it('asks for at least one area and rejects bad files', () => {
    expect(() => redact(mupdf, fx('report.pdf'), 'report.pdf', [], { black: true, stripMeta: true, queries: [] })).toThrow('Mark something');
    expect(() => findText(mupdf, fx('locked.pdf'), 'locked.pdf', 'x', false)).toThrow('password protected');
    expect(() => findText(mupdf, fx('corrupt.pdf'), 'corrupt.pdf', 'x', false)).toThrow('could not be read');
  });
});
