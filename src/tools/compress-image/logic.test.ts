import { describe, it, expect } from 'vitest';
import { pngColors, savingsSummary } from './logic';

describe('compress-image logic', () => {
  it('maps quality to a PNG colour budget', () => {
    expect(pngColors(100)).toBeUndefined();
    expect(pngColors(99)).toBe(253);
    expect(pngColors(50)).toBe(128);
    expect(pngColors(1)).toBe(8);
  });
  it('summarises savings and kept files', () => {
    expect(savingsSummary([{ before: 2000, after: 1000, kept: false }, { before: 1000, after: 500, kept: false }])).toBe('Saved 1.5 KB (50%) across 2 images.');
    expect(savingsSummary([{ before: 2000, after: 1000, kept: false }, { before: 1000, after: 1000, kept: true }])).toBe('Saved 1.0 KB (33%) across 2 images. 1 was kept as it was, because compressing made it larger.');
    expect(savingsSummary([{ before: 1000, after: 1000, kept: true }])).toBe('No savings across 1 image. It was kept as it was, because compressing made it larger.');
  });
});
