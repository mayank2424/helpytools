import { describe, it, expect } from 'vitest';
import { gridShape, templateCells, cellBoxes, coverCrop, nudgePan, boxAt, templatesFor, templateLabel, swapItems } from './logic';

describe('collage templates', () => {
  it('picks a grid shape', () => {
    expect(gridShape(2)).toEqual({ cols: 2, rows: 1 });
    expect(gridShape(4)).toEqual({ cols: 2, rows: 2 });
    expect(gridShape(5)).toEqual({ cols: 3, rows: 2 });
    expect(gridShape(9)).toEqual({ cols: 3, rows: 3 });
    expect(templateLabel('grid', 9)).toBe('Grid 3x3');
    expect(templateLabel('big-side', 3)).toBe('1 + 2 side');
  });
  it('offers 1 + n only for 3 to 5 images', () => {
    expect(templatesFor(2)).toEqual(['grid', 'row', 'column']);
    expect(templatesFor(3)).toEqual(['grid', 'big-side', 'big-bottom', 'row', 'column']);
    expect(templatesFor(6)).toEqual(['grid', 'row', 'column']);
  });
  it('stretches a short last grid row', () => {
    const c = templateCells('grid', 3);
    expect(c).toEqual([{ x: 0, y: 0, w: 0.5, h: 0.5 }, { x: 0.5, y: 0, w: 0.5, h: 0.5 }, { x: 0, y: 0.5, w: 1, h: 0.5 }]);
  });
  it('builds 1 + 2', () => {
    const c = templateCells('big-side', 3);
    expect(c[0]).toEqual({ x: 0, y: 0, w: 2 / 3, h: 1 });
    expect(c[2].x).toBeCloseTo(2 / 3); expect(c[2].y).toBe(0.5); expect(c[2].w).toBeCloseTo(1 / 3); expect(c[2].h).toBe(0.5);
  });
  it('lays out pixels with equal gaps', () => {
    const b = cellBoxes(templateCells('row', 2), 1000, 500, 10);
    expect(b).toEqual([{ x: 10, y: 10, w: 485, h: 480 }, { x: 505, y: 10, w: 485, h: 480 }]);
    const g = cellBoxes(templateCells('grid', 4), 1080, 1080, 0);
    expect(g[3]).toEqual({ x: 540, y: 540, w: 540, h: 540 });
    expect(boxAt(g, 600, 10)).toBe(1);
    expect(boxAt(b, 500, 100)).toBe(-1);
  });
  it('3x3 with a gap covers the canvas symmetrically', () => {
    const b = cellBoxes(templateCells('grid', 9), 1080, 1080, 12);
    expect(b[0].x).toBe(12);
    expect(b[8].x + b[8].w).toBe(1068);
    expect(b[4].x - (b[3].x + b[3].w)).toBe(12);
  });
});

describe('cover framing', () => {
  it('fills the cell and centres', () => {
    expect(coverCrop(400, 200, 100, 100)).toEqual({ sx: 100, sy: 0, sw: 200, sh: 200, scale: 0.5 });
  });
  it('zooms and pans to the edges', () => {
    const r = coverCrop(400, 200, 100, 100, 2, -1, 1);
    expect(r).toEqual({ sx: 0, sy: 100, sw: 100, sh: 100, scale: 1 });
  });
  it('drags the pan', () => {
    // 200 source px of room, scale 0.5: dragging 50 output px moves 100 source px, a pan change of 1.
    expect(nudgePan(0, 50, 400, 200, 0.5)).toBe(-1);
    expect(nudgePan(0, -25, 400, 200, 0.5)).toBe(0.5);
    expect(nudgePan(0.3, 10, 200, 200, 0.5)).toBe(0);
  });
  it('swaps', () => {
    expect(swapItems(['a', 'b', 'c'], 0, 2)).toEqual(['c', 'b', 'a']);
    expect(swapItems(['a'], 0, 4)).toEqual(['a']);
  });
});
