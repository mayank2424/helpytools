import { describe, it, expect } from 'vitest';
import { applyDiscounts } from './logic';

describe('applyDiscounts', () => {
  it('single percentage', () => {
    expect(applyDiscounts(80, [{ kind: 'pct', value: 25 }])).toMatchObject({ afterDiscounts: 60, savings: 20, effectivePct: 25, tax: 0, final: 60 });
  });
  it('stacked discounts compound: 20% then 10% is 28%, not 30%', () => {
    const r = applyDiscounts(100, [{ kind: 'pct', value: 20 }, { kind: 'pct', value: 10 }]);
    expect(r.steps).toEqual([{ label: '20% off', off: 20, after: 80 }, { label: '10% off', off: 8, after: 72 }]);
    expect([r.afterDiscounts, r.savings, r.effectivePct]).toEqual([72, 28, 28]);
  });
  it('fixed amounts, tax afterwards, never below zero', () => {
    const r = applyDiscounts(49.99, [{ kind: 'pct', value: 15 }, { kind: 'amount', value: 5 }], 8.25);
    expect([r.steps[0].off, r.afterDiscounts, r.tax, r.final, r.effectivePct]).toEqual([7.5, 37.49, 3.09, 40.58, 25.01]);
    expect(applyDiscounts(10, [{ kind: 'amount', value: 25 }]).final).toBe(0);
  });
});
