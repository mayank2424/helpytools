import { describe, it, expect } from 'vitest';
import { toLocalInput, fromLocalInput, splitKeywords } from './logic';

describe('metadata helpers', () => {
  it('round-trips local dates', () => {
    const d = new Date(2026, 0, 15, 9, 5);
    expect(toLocalInput(d)).toBe('2026-01-15T09:05');
    expect(fromLocalInput('2026-01-15T09:05')!.getTime()).toBe(d.getTime());
    expect(toLocalInput(null)).toBe('');
    expect(fromLocalInput('')).toBeNull();
  });
  it('splits keywords', () => {
    expect(splitKeywords('tax, 2026;  receipts ,')).toEqual(['tax', '2026', 'receipts']);
  });
});
