import { describe, it, expect } from 'vitest';
import { fillTokens, isoDate } from './logic';

describe('fillTokens', () => {
  const v = { page: 3, total: 9, date: '2026-12-02', file: 'report', title: 'Q4' };
  it('replaces every token', () => {
    expect(fillTokens('{file}: page {page} of {total}', v)).toBe('report: page 3 of 9');
    expect(fillTokens('{TITLE} {date}', v)).toBe('Q4 2026-12-02');
    expect(fillTokens('{nope} stays', v)).toBe('{nope} stays');
  });
  it('formats dates', () => {
    expect(isoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});
