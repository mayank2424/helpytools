import { describe, it, expect } from 'vitest';
import { gpa, LETTER_POINTS, gradePoints } from './logic';

describe('gpa', () => {
  it('weights grade points by credits', () => {
    expect(gpa([{ points: 4, credits: 3 }, { points: 3, credits: 4 }, { points: 2, credits: 1 }])).toEqual({ gpa: 3.25, credits: 8, qualityPoints: 26 });
  });
  it('skips rows with no credits and returns null with nothing to count', () => {
    expect(gpa([{ points: 4, credits: 0 }, { points: 2, credits: 2 }])?.gpa).toBe(2);
    expect(gpa([])).toBeNull();
    expect(gpa([{ points: 3, credits: 0 }])).toBeNull();
  });
  it('folds in an earlier GPA and its credits for a cumulative GPA', () => {
    expect(gpa([{ points: 4, credits: 15 }], { gpa: 3, credits: 45 })).toEqual({ gpa: 3.25, credits: 60, qualityPoints: 195 });
  });
  it('maps US letter grades on the 4.0 scale and checks 10 point grades', () => {
    expect(LETTER_POINTS['A']).toBe(4);
    expect(LETTER_POINTS['B+']).toBe(3.3);
    expect(gradePoints('A-', '4')).toBe(3.7);
    expect(gradePoints('8.5', '10')).toBe(8.5);
    expect(gradePoints('11', '10')).toBeNull();
    expect(gradePoints('Q', '4')).toBeNull();
  });
});
