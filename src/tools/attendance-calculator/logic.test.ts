import { describe, it, expect } from 'vitest';
import { attendance } from './logic';

describe('attendance', () => {
  it('works out how many classes you can miss when above the target', () => {
    expect(attendance(36, 40, 75)).toEqual({ ok: true, percent: 90, canMiss: 8, mustAttend: 0 });
  });
  it('works out how many classes in a row you must attend when below the target', () => {
    expect(attendance(20, 40, 75)).toEqual({ ok: true, percent: 50, canMiss: 0, mustAttend: 40 });
    expect(attendance(29, 40, 75).mustAttend).toBe(4); // 33/44 = 75%
  });
  it('exactly on the target means no classes to spare', () => {
    expect(attendance(30, 40, 75)).toEqual({ ok: true, percent: 75, canMiss: 0, mustAttend: 0 });
  });
  it('rejects impossible input', () => {
    expect(attendance(41, 40, 75).ok).toBe(false);
    expect(attendance(5, 0, 75).ok).toBe(false);
    expect(attendance(10, 20, 0).ok).toBe(false);
    expect(attendance(-1, 20, 75).ok).toBe(false);
  });
  it('a 100% target below 100% can never be reached', () => {
    const r = attendance(9, 10, 100);
    expect(r.ok).toBe(true);
    expect(r.mustAttend).toBe(Infinity);
  });
});
