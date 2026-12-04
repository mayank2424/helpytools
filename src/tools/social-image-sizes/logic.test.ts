import { describe, it, expect } from 'vitest';
import { coverRect, panFocal, slotFileName, ratioLabel } from './logic';
import { SLOTS, CHECKED } from './sizes';

describe('coverRect', () => {
  it('centres a square crop of a landscape image', () => {
    expect(coverRect(2000, 1000, 400, 400)).toEqual({ sx: 500, sy: 0, sw: 1000, sh: 1000 });
  });
  it('follows the focal point and stops at the edges', () => {
    expect(coverRect(2000, 1000, 400, 400, 0, 0.5)).toEqual({ sx: 0, sy: 0, sw: 1000, sh: 1000 });
    expect(coverRect(2000, 1000, 400, 400, 0.9, 0.5)).toEqual({ sx: 1000, sy: 0, sw: 1000, sh: 1000 });
    expect(coverRect(2000, 1000, 400, 400, 0.4, 0.5).sx).toBe(300);
  });
  it('crops a wide banner from a tall image', () => {
    const r = coverRect(1000, 2000, 1500, 500, 0.5, 0.25);
    expect(r.sw).toBe(1000);
    expect(r.sh).toBeCloseTo(333.333, 2);
    expect(r.sy).toBeCloseTo(333.333, 2);
  });
  it('zooms in', () => {
    expect(coverRect(1000, 1000, 100, 100, 0.5, 0.5, 2)).toEqual({ sx: 250, sy: 250, sw: 500, sh: 500 });
  });
});

describe('panFocal', () => {
  it('moves the picture with the pointer', () => {
    // 2000 × 1000 into a 100 × 100 view: 10 source px per view px. Dragging right 10 px shows content further left.
    const f = panFocal({ x: 0.5, y: 0.5 }, 10, 0, 2000, 1000, 100, 100);
    expect(f.x).toBeCloseTo(0.45, 5);
    expect(f.y).toBe(0.5);
  });
  it('clamps to the image', () => {
    expect(panFocal({ x: 0.5, y: 0.5 }, 1000, 0, 2000, 1000, 100, 100).x).toBe(0.25);
  });
});

describe('helpers', () => {
  it('names files and ratios', () => {
    expect(slotFileName('x-header', 1500, 500, 'jpg')).toBe('x-header-1500x500.jpg');
    expect(ratioLabel(1080, 1350)).toBe('4:5');
    expect(ratioLabel(1500, 500)).toBe('3:1');
    expect(ratioLabel(1200, 627)).toBe('1.91:1');
  });
});

describe('size data', () => {
  it('every slot has an official https source, a date and unique id', () => {
    const ids = new Set<string>();
    for (const s of SLOTS) {
      expect(s.source).toMatch(/^https:\/\/(help\.instagram\.com|developers\.facebook\.com|help\.x\.com|docs\.x\.com|www\.linkedin\.com|www\.facebook\.com|support\.google\.com|support\.tiktok\.com|help\.pinterest\.com|github\.com\/bluesky-social)\//);
      expect(s.checked).toBe(CHECKED);
      expect(ids.has(s.id)).toBe(false);
      ids.add(s.id);
    }
  });
  it('keeps the checked numbers', () => {
    const by = (id: string) => SLOTS.find((s) => s.id === id)!;
    expect([by('x-header').w, by('x-header').h]).toEqual([1500, 500]);
    expect([by('linkedin-background').w, by('linkedin-background').h]).toEqual([1584, 396]);
    expect([by('linkedin-company-cover').w, by('linkedin-company-cover').h]).toEqual([1512, 256]);
    expect([by('facebook-page-cover').w, by('facebook-page-cover').h]).toEqual([851, 315]);
    expect(by('youtube-banner').safe).toEqual({ w: 1235, h: 338 });
    expect([by('pinterest-pin').w, by('pinterest-pin').h]).toEqual([1000, 1500]);
  });
});
