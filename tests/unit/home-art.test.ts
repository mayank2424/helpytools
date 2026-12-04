import { describe, it, expect } from 'vitest';
import { rankFits, sniffText } from '../../src/kit/home';
import { convertLabels, formatLabel, motifFor, toolArt } from '../../src/data/art';
import { TOOLS } from '../../src/tools/registry';
import type { ClientTool } from '../../src/tools/registry';

const t = (s: string, a: string[], c = 'image'): ClientTool => ({ s, n: s, c: c as ClientTool['c'], d: '', k: [], a });

describe('rankFits', () => {
  it('puts the tool made for this exact format first and catch-alls last', () => {
    const fits = [
      t('checksum-verifier', ['application/*', 'image/*', 'video/*', 'audio/*']),
      t('app-icon-generator', ['image/*', '.png', '.jpg', '.heic']),
      t('compress-image', ['image/*', '.jpg', '.png', '.heic', '.webp']),
      t('heic-to-jpg', ['image/heic', '.heic']),
    ];
    const out = rankFits(fits, [{ name: 'a.heic', type: 'image/heic' }], ['compress-image', 'heic-to-jpg']).map((x) => x.s);
    expect(out[0]).toBe('heic-to-jpg');
    expect(out.at(-1)).toBe('checksum-verifier');
  });
  it('honours a forced first tool', () => {
    const out = rankFits([t('a', ['.txt']), t('b', ['.txt'])], [{ name: 'x.txt' }], [], 'b');
    expect(out[0].s).toBe('b');
  });
});

describe('sniffText', () => {
  it('spots JSON, JWT, links and Base64', () => {
    expect(sniffText('{"a":1}')?.slug).toBe('json-formatter');
    expect(sniffText('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc')?.slug).toBe('jwt-decoder');
    expect(sniffText('https://fnrow.com/merge-pdf')?.slug).toBe('qr-code-generator');
    expect(sniffText('aGVsbG8gd29ybGQgaGVsbG8h')?.slug).toBe('base64');
    expect(sniffText('just some words')).toBeNull();
    expect(sniffText('{not json')).toBeNull();
  });
});

describe('card art', () => {
  it('reads format pairs from slugs', () => {
    expect(convertLabels('heic-to-jpg')).toEqual(['HEIC', 'JPG']);
    expect(convertLabels('html-to-markdown')).toEqual(['HTML', 'MD']);
    expect(convertLabels('merge-pdf')).toBeNull();
  });
  it('labels inputs by their first concrete extension', () => {
    expect(formatLabel({ accepts: ['image/*', '.jpg'], category: 'image' })).toBe('JPG');
    expect(formatLabel({ accepts: [], category: 'dev' })).toBe('CODE');
  });
  it('picks sensible motifs', () => {
    expect(motifFor({ slug: 'compress-pdf', category: 'pdf' })).toBe('compress');
    expect(motifFor({ slug: 'image-color-palette', category: 'image' })).toBe('swatch');
    expect(motifFor({ slug: 'add-days-to-date', category: 'everyday' })).toBe('keypad');
    expect(motifFor({ slug: 'trim-audio', category: 'audio' })).toBe('trim');
  });
  it('draws valid, decorative SVG for every tool', () => {
    for (const tool of TOOLS) {
      const svg = toolArt(tool);
      expect(svg.startsWith('<svg class="art"')).toBe(true);
      expect(svg).toContain('aria-hidden="true"');
      expect(svg).not.toMatch(/NaN|undefined/);
    }
  });
});
