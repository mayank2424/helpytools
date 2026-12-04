import { describe, it, expect } from 'vitest';
import { extractName } from './logic';

describe('extractName', () => {
  it('names short selections after their ranges', () => {
    expect(extractName('Report.PDF', [1, 2, 3, 7])).toBe('Report-pages-1-3_7.pdf');
  });
  it('falls back for long selections', () => {
    expect(extractName('a.pdf', [1, 3, 5, 7, 9, 11, 13, 15, 17, 19])).toBe('a-extract.pdf');
  });
});
