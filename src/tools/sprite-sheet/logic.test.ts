import { describe, it, expect } from 'vitest';
import { gridLayout, packLayout, classNames, spriteCss, spriteJson, splitRects, isEmpty, frameName, autoColumns } from './logic';

const sq = (name: string, w = 64, h = 64) => ({ name, w, h });

describe('grid layout', () => {
  it('places four 64px frames in a 2x2 with padding', () => {
    const l = gridLayout([sq('a'), sq('b'), sq('c'), sq('d')], autoColumns(4), 2);
    expect(l.width).toBe(134);
    expect(l.height).toBe(134);
    expect(l.frames[3]).toEqual({ name: 'd', x: 68, y: 68, w: 64, h: 64 });
  });
  it('uses the largest image as the cell', () => {
    const l = gridLayout([sq('a', 10, 20), sq('b', 30, 5), sq('c', 8, 8)], 3, 0);
    expect(l).toEqual({ width: 90, height: 20, frames: [{ name: 'a', x: 0, y: 0, w: 10, h: 20 }, { name: 'b', x: 30, y: 0, w: 30, h: 5 }, { name: 'c', x: 60, y: 0, w: 8, h: 8 }] });
  });
});

describe('packed layout', () => {
  it('packs tallest first, keeps the input order', () => {
    const l = packLayout([sq('s', 10, 10), sq('t', 20, 40), sq('w', 40, 20), sq('u', 20, 20)], 0);
    // Area 2100, target width ceil(sqrt) = 46: t fills row 1, w wraps to row 2, u wraps to row 3 and s fits beside it.
    expect(l.frames.map((f) => [f.name, f.x, f.y])).toEqual([['s', 20, 60], ['t', 0, 0], ['w', 0, 40], ['u', 0, 60]]);
    expect([l.width, l.height]).toEqual([40, 80]);
    for (const a of l.frames) for (const b of l.frames) {
      if (a === b) continue;
      const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      expect(overlap, `${a.name} overlaps ${b.name}`).toBe(false);
    }
    for (const f of l.frames) { expect(f.x + f.w).toBeLessThanOrEqual(l.width); expect(f.y + f.h).toBeLessThanOrEqual(l.height); }
  });
  it('packs equal squares exactly', () => {
    const l = packLayout([sq('a'), sq('b'), sq('c'), sq('d')], 0);
    expect([l.width, l.height]).toEqual([128, 128]);
    expect(l.frames.map((f) => [f.x, f.y])).toEqual([[0, 0], [64, 0], [0, 64], [64, 64]]);
  });
  it('pads the edges and between frames', () => {
    const l = packLayout([sq('a'), sq('b')], 4);
    expect(l.frames).toEqual([{ name: 'a', x: 4, y: 4, w: 64, h: 64 }, { name: 'b', x: 4, y: 72, w: 64, h: 64 }]);
    expect([l.width, l.height]).toEqual([72, 140]);
  });
});

describe('css and json', () => {
  it('makes class names', () => {
    expect(classNames(['Walk 01.png', 'walk_01.png', 'Walk-01.gif', '1.png', '***.png'])).toEqual(['walk-01', 'walk_01', 'walk-01-2', 'f1', 'frame']);
  });
  it('writes css', () => {
    const css = spriteCss(gridLayout([sq('a.png'), sq('b.png')], 2, 0), 'sheet.png');
    expect(css).toContain('background-image: url("sheet.png");');
    expect(css).toContain('.sprite-a { width: 64px; height: 64px; background-position: 0 0; }');
    expect(css).toContain('.sprite-b { width: 64px; height: 64px; background-position: -64px 0; }');
  });
  it('writes json', () => {
    const j = JSON.parse(spriteJson(gridLayout([sq('a.png'), sq('a.png')], 1, 0), 'sheet.png'));
    expect(j.meta.size).toEqual({ w: 64, h: 128 });
    expect(j.frames['a.png (2)'].frame).toEqual({ x: 0, y: 64, w: 64, h: 64 });
  });
});

describe('split', () => {
  it('splits a 4x2 sheet', () => {
    const s = splitRects(256, 128, 4, 2);
    expect([s.w, s.h, s.rects.length]).toEqual([64, 64, 8]);
    expect(s.rects[5]).toEqual({ x: 64, y: 64 });
  });
  it('honours gap and margin', () => {
    const s = splitRects(134, 134, 2, 2, 2, 2);
    expect([s.w, s.h]).toEqual([64, 64]);
    expect(s.rects[3]).toEqual({ x: 68, y: 68 });
  });
  it('refuses impossible splits', () => {
    expect(() => splitRects(10, 10, 20, 1)).toThrow(/no room/);
  });
  it('detects empty frames and names them', () => {
    expect(isEmpty(new Uint8ClampedArray([255, 0, 0, 0, 0, 0, 0, 0]))).toBe(true);
    expect(isEmpty(new Uint8ClampedArray([0, 0, 0, 1]))).toBe(false);
    expect(frameName('sheet', 0, 8)).toBe('sheet-01.png');
    expect(frameName('sheet', 99, 120)).toBe('sheet-100.png');
  });
});
