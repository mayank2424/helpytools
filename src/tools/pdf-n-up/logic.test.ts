import { describe, it, expect } from 'vitest';
import { sheetPlan } from './logic';
import { fitInto, rotatedOrigin } from '../merge-pdf/shared/geometry';

describe('n-up plans', () => {
  it('2-up on landscape sheets', () => {
    const p = sheetPlan('2', 5, false);
    expect([p.cols, p.rows, p.landscape]).toEqual([2, 1, true]);
    expect(p.sheets.map((s) => s.cells)).toEqual([[1, 2], [3, 4], [5]]);
  });
  it('4-up', () => expect(sheetPlan('4', 9, false).sheets.length).toBe(3));
  it('booklet sides with blanks', () => {
    const p = sheetPlan('booklet', 6, false);
    expect(p.sheets.map((s) => s.cells)).toEqual([[0, 1], [2, 0], [6, 3], [4, 5]]);
  });
  it('fits and rotates', () => {
    expect(fitInto(100, 200, 100, 100)).toEqual({ scale: 0.5, dx: 25, dy: 0 });
    expect(rotatedOrigin(90, 100, 200, 1)).toEqual([0, 100]);
    expect(rotatedOrigin(270, 100, 200, 0.5)).toEqual([100, 0]);
  });
});
