import { describe, it, expect } from 'vitest';
import { numberPlan, numberLabel } from './logic';
import { anchorText, toPage, visualRectToPage, visualSize, bookletSides } from '../merge-pdf/shared/geometry';

describe('page numbers', () => {
  it('formats labels', () => {
    expect(numberLabel('page-n-of', 2, 9)).toBe('Page 2 of 9');
    expect(numberLabel('n-slash', 3, 4)).toBe('3 / 4');
  });
  it('plans with start and skip-first', () => {
    expect(numberPlan(3, 'n-of', 1, false)).toEqual(['1 of 3', '2 of 3', '3 of 3']);
    expect(numberPlan(4, 'page-n-of', 1, true)).toEqual([null, 'Page 1 of 3', 'Page 2 of 3', 'Page 3 of 3']);
    expect(numberPlan(2, 'n', 10, false)).toEqual(['10', '11']);
  });
});

describe('geometry', () => {
  const box = { x: 0, y: 0, width: 600, height: 800 };
  it('maps visual points to page space for each rotation', () => {
    expect(toPage(0, box, 10, 20)).toEqual([10, 20]);
    expect(toPage(90, box, 10, 20)).toEqual([580, 10]);
    expect(toPage(180, box, 10, 20)).toEqual([590, 780]);
    expect(toPage(270, box, 10, 20)).toEqual([20, 790]);
    expect(toPage(0, { x: 5, y: 7, width: 100, height: 100 }, 1, 1)).toEqual([6, 8]);
  });
  it('maps rectangles and sizes', () => {
    expect(visualSize(600, 800, 90)).toEqual([800, 600]);
    expect(visualRectToPage(90, box, { x: 0, y: 0, width: 100, height: 50 })).toEqual({ x: 550, y: 0, width: 50, height: 100 });
  });
  it('anchors text', () => {
    expect(anchorText('bottom-center', 600, 800, 100, 10, 30)).toEqual([250, 30]);
    expect(anchorText('top-right', 600, 800, 100, 12, 30)).toEqual([470, 761]);
  });
  it('imposes booklets', () => {
    expect(bookletSides(8)).toEqual([[8, 1], [2, 7], [6, 3], [4, 5]]);
    expect(bookletSides(5)).toEqual([[0, 1], [2, 0], [0, 3], [4, 5]]);
  });
});
