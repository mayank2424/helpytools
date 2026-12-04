import { describe, it, expect } from 'vitest';
import { tipSplit } from './logic';

describe('tipSplit', () => {
  it('plain tip and split', () => {
    expect(tipSplit(84.5, 15, 1)).toEqual({ tip: 12.68, total: 97.18, perPerson: 97.18, tipPerPerson: 12.68, centLess: 0, effectivePct: 15.01 });
    expect(tipSplit(120, 20, 4)).toEqual({ tip: 24, total: 144, perPerson: 36, tipPerPerson: 6, centLess: 0, effectivePct: 20 });
  });
  it('uneven cents', () => {
    const r = tipSplit(100, 0, 3);
    expect([r.total, r.perPerson, r.centLess]).toEqual([100, 33.34, 2]);
  });
  it('round the tip up', () => {
    expect(tipSplit(84.5, 15, 1, 'tip')).toMatchObject({ tip: 13, total: 97.5 });
  });
  it('round each share up', () => {
    const r = tipSplit(84.5, 15, 3, 'person');
    expect([r.perPerson, r.total, r.tip, r.centLess, r.effectivePct]).toEqual([33, 99, 14.5, 0, 17.16]);
  });
});
