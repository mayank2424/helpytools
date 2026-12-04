import { describe, it, expect } from 'vitest';
import { costPerCall, cost, money, parsePrice } from './logic';
import { PRICES } from './prices';

const m = { id: 'x', name: 'X', input: 3, cachedInput: 0.3, cacheWrite: 3.75, output: 15 };
const u = (o: Partial<Parameters<typeof costPerCall>[1]>) => ({ input: 0, cached: 0, cacheWrite: 0, output: 0, callsPerDay: 1, daysPerMonth: 30, ...o });

describe('cost', () => {
  it('charges input and output per million tokens', () => {
    expect(costPerCall(m, u({ input: 1_000_000, output: 1_000_000 }))).toBeCloseTo(18, 10);
  });
  it('splits cached reads and writes out of the input', () => {
    expect(costPerCall(m, u({ input: 10_000, cached: 8_000, cacheWrite: 1_000, output: 500 }))).toBeCloseTo((1000 * 3 + 8000 * 0.3 + 1000 * 3.75 + 500 * 15) / 1e6, 12);
  });
  it('falls back to the input price when there is no cache price, and clamps cached to input', () => {
    expect(costPerCall({ ...m, cachedInput: null, cacheWrite: null }, u({ input: 100, cached: 500 }))).toBeCloseTo(300 / 1e6, 12);
  });
  it('scales to day, month and year', () => {
    const c = cost(m, u({ input: 1000, output: 1000, callsPerDay: 100 }));
    expect(c.perCall).toBeCloseTo(0.018, 12);
    expect(c.perDay).toBeCloseTo(1.8, 10);
    expect(c.perMonth).toBeCloseTo(54, 10);
    expect(c.perYear).toBeCloseTo(648, 10);
  });
  it('formats money', () => {
    expect(money(0)).toBe('$0');
    expect(money(0.0012345)).toBe('$0.0012');
    expect(money(12.345)).toBe('$12.35');
    expect(money(1234.5)).toBe('$1,235');
  });
  it('parses price fields', () => {
    expect(parsePrice('')).toBe(null);
    expect(parsePrice('2.5')).toBe(2.5);
    expect(parsePrice('-1')).toBe(null);
  });
  it('has a source URL, a date and sane numbers for every price', () => {
    for (const p of PRICES) {
      expect(p.url).toMatch(/^https:\/\//);
      expect(p.checked).toMatch(/^\d{1,2} \w{3} \d{4}$/);
      for (const x of p.models) { expect(x.input).toBeGreaterThan(0); expect(x.output).toBeGreaterThanOrEqual(x.input); }
    }
  });
});
