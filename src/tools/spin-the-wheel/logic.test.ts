import { describe, it, expect } from 'vitest';
import { segmentAt, targetRotation, easeOut, mod, fitLabel } from './logic';

const PI = Math.PI;

describe('segmentAt', () => {
  it('reads the segment under the top pointer', () => {
    expect(segmentAt(0, 4)).toBe(0);
    // Turning the wheel 45 degrees anticlockwise brings 45 degrees into segment 0 under the pointer.
    expect(segmentAt(-PI / 4, 4)).toBe(0);
    expect(segmentAt(-3 * PI / 4, 4)).toBe(1);
    // Turning clockwise by 45 degrees shows the last segment.
    expect(segmentAt(PI / 4, 4)).toBe(3);
    expect(segmentAt(PI / 4 + 10 * PI, 4)).toBe(3);
    expect(segmentAt(-PI, 6)).toBe(3);
  });
  it('handles one segment and none', () => {
    expect(segmentAt(1.234, 1)).toBe(0);
    expect(segmentAt(0, 0)).toBe(-1);
  });
});

describe('targetRotation', () => {
  it('lands every winner under the pointer after full turns', () => {
    for (const n of [2, 3, 5, 6, 12]) {
      for (let w = 0; w < n; w++) {
        for (const current of [0, 1.1, -7.3, 40]) {
          const r = targetRotation(current, w, n, 5, 0.5);
          expect(segmentAt(r, n)).toBe(w);
          expect(r - current).toBeGreaterThanOrEqual(5 * 2 * PI);
          expect(r - current).toBeLessThan(6 * 2 * PI);
        }
      }
    }
  });
  it('exact value for a simple case', () => {
    // 4 segments, winner 1, middle offset: local angle 3pi/4, so the wheel stops at -3pi/4 mod 2pi = 5pi/4 plus 2 turns.
    expect(targetRotation(0, 1, 4, 2)).toBeCloseTo(4 * PI + 5 * PI / 4, 10);
  });
  it('offsets near the edge stay inside the segment', () => {
    expect(segmentAt(targetRotation(0.3, 2, 8, 4, 0.1), 8)).toBe(2);
    expect(segmentAt(targetRotation(0.3, 2, 8, 4, 0.9), 8)).toBe(2);
  });
});

describe('helpers', () => {
  it('easeOut', () => {
    expect(easeOut(0)).toBe(0);
    expect(easeOut(1)).toBe(1);
    expect(easeOut(0.5)).toBe(0.875);
    expect(easeOut(2)).toBe(1);
  });
  it('mod', () => expect(mod(-1, 4)).toBe(3));
  it('fitLabel', () => {
    expect(fitLabel('Pizza', 10)).toBe('Pizza');
    expect(fitLabel('A very long entry name', 8)).toBe('A very…');
  });
});
