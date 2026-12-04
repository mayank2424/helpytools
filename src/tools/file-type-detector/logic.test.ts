import { describe, it, expect } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { detect, verdict, fixedName, hex, zipNames, KINDS } from './logic';

const b = (...parts: (number[] | string)[]) => {
  const out: number[] = [];
  for (const p of parts) if (typeof p === 'string') for (const c of p) out.push(c.charCodeAt(0)); else out.push(...p);
  return new Uint8Array(out);
};
const pad = (u: Uint8Array, n = 64) => { const o = new Uint8Array(Math.max(n, u.length)); o.set(u); return o; };
const at = (offset: number, sig: Uint8Array, total = offset + sig.length + 8) => { const o = new Uint8Array(total); o.set(sig, offset); return o; };
const ftyp = (brand: string, ...compat: string[]) => b([0, 0, 0, 16 + compat.length * 4], 'ftyp', brand, [0, 0, 0, 0], ...compat);
const id = (u: Uint8Array, tail?: Uint8Array) => detect(u, tail, u.length)?.id ?? null;

describe('magic bytes', () => {
  const cases: [string, Uint8Array][] = [
    ['png', pad(b([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], [0, 0, 0, 13], 'IHDR'))],
    ['apng', pad(b([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], [0, 0, 0, 0], 'IHDR', [0, 0, 0, 0], [0, 0, 0, 8], 'acTL'))],
    ['jpeg', pad(b([0xff, 0xd8, 0xff, 0xe0]))],
    ['gif', pad(b('GIF89a'))],
    ['webp', pad(b('RIFF', [0, 0, 0, 0], 'WEBPVP8 '))],
    ['wav', pad(b('RIFF', [0, 0, 0, 0], 'WAVEfmt '))],
    ['avi', pad(b('RIFF', [0, 0, 0, 0], 'AVI LIST'))],
    ['bmp', pad(b('BM', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [40, 0, 0, 0]))],
    ['ico', pad(b([0, 0, 1, 0, 1, 0]))],
    ['cur', pad(b([0, 0, 2, 0, 1, 0]))],
    ['tiff', pad(b([0x49, 0x49, 0x2a, 0]))],
    ['heic', pad(ftyp('heic', 'mif1'))],
    ['avif', pad(ftyp('avif', 'mif1'))],
    ['heif', pad(ftyp('mif1', 'miaf'))],
    ['mov', pad(ftyp('qt  '))],
    ['3gp', pad(ftyp('3gp4', 'isom'))],
    ['m4a', pad(ftyp('M4A ', 'isom'))],
    ['mp4', pad(ftyp('isom', 'mp41'))],
    ['jxl', pad(b([0xff, 0x0a, 0xfa]))],
    ['jp2', pad(b([0, 0, 0, 0x0c], 'jP  ', [0x0d, 0x0a, 0x87, 0x0a]))],
    ['psd', pad(b('8BPS', [0, 1]))],
    ['icns', pad(b('icns'))],
    ['pdf', pad(b('%PDF-1.7\n'))],
    ['ps', pad(b('%!PS-Adobe-3.0'))],
    ['rtf', pad(b('{\\rtf1\\ansi'))],
    ['7z', pad(b([0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c, 0, 4]))],
    ['rar', pad(b('Rar!', [0x1a, 0x07, 0x00]))],
    ['gzip', pad(b([0x1f, 0x8b, 0x08]))],
    ['bzip2', pad(b('BZh9'))],
    ['xz', pad(b([0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00]))],
    ['zstd', pad(b([0x28, 0xb5, 0x2f, 0xfd]))],
    ['lz4', pad(b([0x04, 0x22, 0x4d, 0x18]))],
    ['compress', pad(b([0x1f, 0x9d, 0x90]))],
    ['tar', at(257, b('ustar\x0000'), 512)],
    ['cab', pad(b('MSCF', [0, 0, 0, 0]))],
    ['deb', pad(b('!<arch>\ndebian-binary   '))],
    ['ar', pad(b('!<arch>\nfoo.o/          '))],
    ['mp3', pad(b('ID3', [4, 0, 0]))],
    ['mp3', pad(b([0xff, 0xfb, 0x90, 0x64]))],
    ['aac', pad(b([0xff, 0xf1, 0x50, 0x80]))],
    ['flac', pad(b('fLaC'))],
    ['ogg', pad(b('OggS', [0]))],
    ['aiff', pad(b('FORM', [0, 0, 0, 0], 'AIFF'))],
    ['midi', pad(b('MThd', [0, 0, 0, 6]))],
    ['amr', pad(b('#!AMR\n'))],
    ['webm', pad(b([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0x82, 0x84], 'webm'))],
    ['mkv', pad(b([0x1a, 0x45, 0xdf, 0xa3, 0xa3, 0x42, 0x82, 0x88], 'matroska'))],
    ['flv', pad(b('FLV', [1, 5]))],
    ['asf', pad(b([0x30, 0x26, 0xb2, 0x75, 0x8e, 0x66, 0xcf, 0x11]))],
    ['mpegts', (() => { const u = new Uint8Array(400); u[0] = u[188] = u[376] = 0x47; return u; })()],
    ['mpeg', pad(b([0, 0, 1, 0xba]))],
    ['woff', pad(b('wOFF'))],
    ['woff2', pad(b('wOF2'))],
    ['ttf', pad(b([0, 1, 0, 0, 0, 0x10]))],
    ['otf', pad(b('OTTO'))],
    ['sqlite', pad(b('SQLite format 3', [0]))],
    ['wasm', pad(b([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]))],
    ['elf', pad(b([0x7f, 0x45, 0x4c, 0x46, 2]))],
    ['macho', pad(b([0xcf, 0xfa, 0xed, 0xfe]))],
    ['macho', pad(b([0xca, 0xfe, 0xba, 0xbe, 0, 0, 0, 2]))],
    ['javaclass', pad(b([0xca, 0xfe, 0xba, 0xbe, 0, 0, 0, 0x41]))],
    ['exe', pad(b('MZ', [0x90, 0]))],
    ['cfb', pad(b([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))],
    ['bplist', pad(b('bplist00'))],
    ['iso', at(0x8001, b('CD001'))],
    ['xml', b('<?xml version="1.0"?><root/>')],
    ['svg', b('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"></svg>')],
    ['svg', b('<svg viewBox="0 0 1 1"></svg>')],
    ['html', b('<!DOCTYPE html><html></html>')],
    ['json', b('{"a": [1, 2, 3]}')],
    ['vcard', b('BEGIN:VCARD\r\nVERSION:3.0\r\nEND:VCARD\r\n')],
    ['ics', b('BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n')],
    ['pem', b('-----BEGIN CERTIFICATE-----\nMIIB\n')],
    ['shebang', b('#!/bin/sh\necho hi\n')],
    ['text', b('name,qty\napple,3\n')],
    ['text', b([0xef, 0xbb, 0xbf], 'hello')],
  ];
  it.each(cases)('%s', (expected, bytes) => { expect(id(bytes)).toBe(expected); });

  it('knows over 40 formats', () => { expect(Object.keys(KINDS).length).toBeGreaterThan(80); expect(new Set(cases.map((c) => c[0])).size).toBeGreaterThan(70); });

  it('handles empty, unknown and binary noise', () => {
    expect(id(new Uint8Array(0))).toBe('empty');
    expect(id(b([0x00, 0x01, 0x02, 0x03, 0x99, 0x00, 0xff]))).toBe(null);
  });

  it('detects Apple disk images from the tail', () => {
    const tail = new Uint8Array(1024); tail.set(b('koly'), 512);
    expect(detect(new Uint8Array([1, 2, 3, 0, 0]), tail, 10_000_000)?.id).toBe('dmg');
  });
});

describe('zip based formats', () => {
  const z = (files: Record<string, Uint8Array | [Uint8Array, { level: 0 }]>) => zipSync(files);
  it('tells Office, OpenDocument, EPUB, JAR and APK apart', () => {
    expect(id(z({ '[Content_Types].xml': strToU8('<x/>'), 'word/document.xml': strToU8('<x/>') }))).toBe('docx');
    expect(id(z({ '[Content_Types].xml': strToU8('<x/>'), 'xl/workbook.xml': strToU8('<x/>') }))).toBe('xlsx');
    expect(id(z({ '[Content_Types].xml': strToU8('<x/>'), 'ppt/presentation.xml': strToU8('<x/>') }))).toBe('pptx');
    expect(id(z({ mimetype: [strToU8('application/vnd.oasis.opendocument.text'), { level: 0 }], 'content.xml': strToU8('<x/>') }))).toBe('odt');
    expect(id(z({ mimetype: [strToU8('application/vnd.oasis.opendocument.spreadsheet'), { level: 0 }] }))).toBe('ods');
    expect(id(z({ mimetype: [strToU8('application/vnd.oasis.opendocument.presentation'), { level: 0 }] }))).toBe('odp');
    expect(id(z({ mimetype: [strToU8('application/epub+zip'), { level: 0 }], 'META-INF/container.xml': strToU8('<x/>') }))).toBe('epub');
    expect(id(z({ 'META-INF/MANIFEST.MF': strToU8('Manifest-Version: 1.0\n'), 'a/B.class': new Uint8Array(4) }))).toBe('jar');
    expect(id(z({ 'AndroidManifest.xml': new Uint8Array(4), 'classes.dex': new Uint8Array(4) }))).toBe('apk');
    expect(id(z({ 'Payload/App.app/Info.plist': new Uint8Array(4) }))).toBe('ipa');
    expect(id(z({ 'hello.txt': strToU8('hi') }))).toBe('zip');
  });
  it('reads the names from the central directory', () => {
    const zip = z({ 'a.txt': strToU8('a'), 'dir/b.txt': strToU8('b') });
    expect(zipNames(zip)).toEqual(['a.txt', 'dir/b.txt']);
    // Only the first bytes available (no central directory): walk local headers.
    expect(zipNames(zip.subarray(0, 60))).toEqual(['a.txt']);
  });
});

describe('verdicts', () => {
  it('flags a lying extension and suggests the right name', () => {
    const v = verdict('holiday.jpg', KINDS.png);
    expect(v.mismatch).toBe(true);
    expect(v.message).toBe('Named .jpg, but it is really a PNG image (.png).');
    expect(fixedName('holiday.jpg', KINDS.png)).toBe('holiday.png');
    expect(fixedName('README', KINDS.pdf)).toBe('README.pdf');
  });
  it('accepts the usual extensions and aliases', () => {
    expect(verdict('photo.JPEG', KINDS.jpeg).mismatch).toBe(false);
    expect(verdict('clip.mov', KINDS.mp4).mismatch).toBe(false);
    expect(verdict('data.csv', KINDS.text).mismatch).toBe(false);
    expect(verdict('page.txt', KINDS.html).mismatch).toBe(false);
    expect(verdict('a.zip', null).message).toMatch(/^Not recognised/);
    expect(verdict('scan', KINDS.pdf)).toMatchObject({ mismatch: true, message: 'No extension. It is a PDF document, usually .pdf.' });
  });
  it('prints the first bytes as hex', () => { expect(hex(b([0x89, 0x50, 0x4e, 0x47]), 4)).toBe('89 50 4E 47'); });
});
