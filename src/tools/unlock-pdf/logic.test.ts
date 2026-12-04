// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as mupdf from 'mupdf';
import { judge } from './logic';
import { unlock } from './core';

const fx = (n: string) => new Uint8Array(readFileSync(`tests/fixtures/pdf2/${n}`));

describe('unlock-pdf logic', () => {
  it('judges authentication results', () => {
    expect(judge('open', 0)).toBe('wrong');
    expect(judge('open', 2)).toBe('ok');
    expect(judge('open', 4)).toBe('ok');
    expect(judge('open', 6)).toBe('ok');
    expect(judge('limits', 2)).toBe('not-owner');
    expect(judge('limits', 4)).toBe('ok');
    expect(judge('limits', 0)).toBe('wrong');
  });
});

describe('unlock-pdf with MuPDF', () => {
  it('removes the open password with the right password', () => {
    const r = unlock(mupdf, fx('locked.pdf'), 'locked.pdf', 'opensesame');
    expect(r.kind).toBe('open');
    const d = new mupdf.PDFDocument(r.bytes);
    expect(d.needsPassword()).toBe(false);
    expect(d.getMetaData('encryption')).toBe('None');
    expect(d.hasPermission('copy')).toBe(true);
    expect(d.loadPage(0).toStructuredText('').asText()).toContain('Quarterly report');
  });
  it('also accepts the owner password', () => {
    expect(unlock(mupdf, fx('locked.pdf'), 'locked.pdf', 'ownersecret').kind).toBe('open');
  });
  it('gives clear errors', () => {
    expect(() => unlock(mupdf, fx('locked.pdf'), 'locked.pdf', 'guess')).toThrow('not right');
    expect(() => unlock(mupdf, fx('owner-only.pdf'), 'owner-only.pdf', '')).toThrow('not the permissions password');
    expect(() => unlock(mupdf, fx('owner-only.pdf'), 'owner-only.pdf', 'wrong')).toThrow(/not right|not the permissions/);
    expect(() => unlock(mupdf, fx('report.pdf'), 'report.pdf', 'x')).toThrow('nothing to remove');
    expect(() => unlock(mupdf, fx('corrupt.pdf'), 'corrupt.pdf', 'x')).toThrow('could not be read');
  });
  it('lifts limits with the owner password', () => {
    const r = unlock(mupdf, fx('owner-only.pdf'), 'owner-only.pdf', 'ownersecret');
    expect(r.kind).toBe('limits');
    expect(new mupdf.PDFDocument(r.bytes).hasPermission('print')).toBe(true);
  });
});
