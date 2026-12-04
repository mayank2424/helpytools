import { describe, it, expect } from 'vitest';
import { syllables, analyse, passiveHints, easeBand } from './logic';

describe('readability', () => {
  it('estimates syllables', () => {
    expect(['cat', 'table', 'reading', 'beautiful', 'readability', 'radio', 'nation', 'the', 'cooked', 'education'].map(syllables)).toEqual([1, 2, 2, 3, 5, 3, 2, 1, 1, 4]);
  });
  it('scores text with the published formulas', () => {
    const r = analyse('The cat sat on the mat. The dog ran.');
    expect(r.words).toBe(9);
    expect(r.sentences).toBe(2);
    expect(r.syllables).toBe(9);
    // 206.835 - 1.015 * 4.5 - 84.6 * 1 = 117.67
    expect(r.ease).toBe(117.7);
    // 0.39 * 4.5 + 11.8 * 1 - 15.59 = -2.035
    expect(r.grade).toBe(-2);
  });
  it('marks likely passive voice', () => {
    expect(passiveHints('The report was written by the team.')).toEqual(['was written']);
    expect(passiveHints('The cake has been eaten and the house was quickly painted.')).toEqual(['has been eaten', 'was quickly painted']);
    expect(passiveHints('I was tired.')).toEqual([]);
  });
  it('bands', () => {
    expect(easeBand(65).label).toBe('Standard');
    expect(easeBand(20).label).toBe('Very confusing');
  });
});
