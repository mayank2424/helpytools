import { describe, it, expect } from 'vitest';
import { newDuration, pitchChange, clampSpeed } from './logic';

describe('speed planning', () => {
  it('computes the new length', () => {
    expect(newDuration(60, 1.5)).toBe(40);
    expect(newDuration(60, 0.5)).toBe(120);
  });
  it('reports pitch change', () => {
    expect(pitchChange(2, false, 0)).toBe(12);
    expect(pitchChange(2, true, 0)).toBe(0);
    expect(pitchChange(1, true, -3)).toBe(-3);
    expect(pitchChange(0.5, false, 2)).toBe(-10);
  });
  it('clamps to the limits of each method', () => {
    expect(clampSpeed(3, true)).toBe(2);
    expect(clampSpeed(3, false)).toBe(3);
    expect(clampSpeed(0.1, false)).toBe(0.25);
  });
});
