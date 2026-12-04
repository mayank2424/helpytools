import { describe, it, expect } from 'vitest';
import { typeScale, cssVars } from './logic';

describe('type scale', () => {
  it('multiplies by the ratio each step', () => {
    const s = typeScale(16, 1.25, 2, 1);
    expect(s.map((x) => x.px)).toEqual([25, 20, 16, 12.8]);
    expect(s.find((x) => x.step === 0)?.rem).toBe(1);
  });
  it('rejects bad input', () => {
    expect(typeScale(0, 1.25)).toEqual([]);
    expect(typeScale(16, 1)).toEqual([]);
  });
  it('writes CSS variables smallest first', () => {
    const css = cssVars(typeScale(16, 1.5, 1, 1));
    expect(css).toContain('--step-minus-1: 0.667rem;');
    expect(css.indexOf('--step-minus-1')).toBeLessThan(css.indexOf('--step-1:'));
  });
});
