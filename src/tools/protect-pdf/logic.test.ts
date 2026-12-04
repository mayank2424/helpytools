// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as mupdf from 'mupdf';
import { permissionsValue, restricts, checkPasswords, randomPassword, encryptOptions, limitList, P_NONE } from './logic';
import { protect } from './core';

const all = { print: true, copy: true, edit: true, annotate: true };

describe('protect-pdf logic', () => {
  it('builds the PDF permission value', () => {
    expect(permissionsValue(all)).toBe(-4);
    expect(permissionsValue({ print: false, copy: false, edit: false, annotate: false })).toBe(P_NONE | 512);
    expect(permissionsValue({ ...all, copy: false })).toBe(-4 & ~16);
    expect(permissionsValue({ ...all, print: false })).toBe(-4 & ~(4 | 2048));
    expect(restricts(all)).toBe(false);
    expect(restricts({ ...all, edit: false })).toBe(true);
  });

  it('checks passwords', () => {
    expect(checkPasswords('', '', '', false)).toMatch(/Type a password/);
    expect(checkPasswords('abc', 'abd', '', false)).toMatch(/do not match/);
    expect(checkPasswords('a,b', 'a,b', '', false)).toMatch(/comma/);
    expect(checkPasswords('abc', 'abc', 'abc', true)).toMatch(/must be different/);
    expect(checkPasswords('abc', 'abc', '', true)).toBeNull();
    expect(checkPasswords('abc', 'abc', 'abc', false)).toBeNull();
  });

  it('makes random passwords and option strings', () => {
    const p = randomPassword(new Uint8Array(24).map((_, i) => i * 7));
    expect(p).toHaveLength(24);
    expect(p).toMatch(/^[A-Za-z2-9]+$/);
    expect(encryptOptions({ method: 'aes-256', open: 'x', owner: 'y', permissions: -4 })).toBe('encrypt=aes-256,user-password=x,owner-password=y,permissions=-4,garbage');
    expect(limitList({ ...all, print: false, copy: false })).toBe('printing, copying');
    expect(limitList(all)).toBe('none');
  });
});

describe('protect-pdf with MuPDF', () => {
  const src = new Uint8Array(readFileSync('tests/fixtures/pdf2/report.pdf'));
  it('encrypts with an open password and limits', () => {
    const out = protect(mupdf, src, 'report.pdf', { method: 'aes-256', open: 'hunter22', owner: 'boss-pass', permissions: permissionsValue({ ...all, print: false, copy: false }) });
    const d = new mupdf.PDFDocument(out);
    expect(d.needsPassword()).toBe(true);
    expect(d.authenticatePassword('nope')).toBe(0);
    expect(d.authenticatePassword('hunter22')).toBe(2);
    expect(d.hasPermission('print')).toBe(false);
    expect(d.hasPermission('copy')).toBe(false);
    expect(d.hasPermission('annotate')).toBe(true);
    expect(d.getMetaData('encryption')).toContain('256-bit AES');
    expect(d.loadPage(0).toStructuredText('').asText()).toContain('FALCONRIDGE');
  });
  it('supports AES-128 and refuses locked input', () => {
    const out = protect(mupdf, src, 'report.pdf', { method: 'aes-128', open: 'pw', owner: 'pw', permissions: -4 });
    expect(new mupdf.PDFDocument(out).getMetaData('encryption')).toContain('128-bit AES');
    expect(() => protect(mupdf, new Uint8Array(readFileSync('tests/fixtures/pdf2/locked.pdf')), 'locked.pdf', { method: 'aes-256', open: 'a', owner: 'a', permissions: -4 })).toThrow('password protected');
  });
});
