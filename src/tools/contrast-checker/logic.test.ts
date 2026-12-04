import { describe, it, expect } from 'vitest';
import { parseColor } from '../color-converter/logic';
import { contrastRatio, showRatio, checks, suggest } from './logic';

const r = (a: string, b: string) => contrastRatio(parseColor(a)!, parseColor(b)!);

describe('contrast checker', () => {
  it('computes WCAG ratios', () => {
    expect(r('#000', '#fff')).toBe(21);
    expect(showRatio(r('#000', '#fff'))).toBe('21.00:1');
    expect(showRatio(r('#777777', '#ffffff'))).toBe('4.47:1');
    expect(showRatio(r('#767676', '#ffffff'))).toBe('4.54:1');
    expect(showRatio(r('#ffffff', '#767676'))).toBe('4.54:1');
    expect(showRatio(r('#1b1a17', '#f3efe6'))).toBe('15.16:1');
  });
  it('never rounds up to a pass', () => {
    expect(showRatio(4.4999)).toBe('4.49:1');
    expect(checks(4.4999).find((c) => c.id === 'aa-normal')!.pass).toBe(false);
    expect(checks(4.5).map((c) => c.pass)).toEqual([true, true, false, true, true]);
  });
  it('composites translucent text over the background', () => {
    expect(showRatio(r('rgba(0,0,0,0.5)', '#ffffff'))).toBe(showRatio(r('#808080', '#ffffff')));
  });
  it('suggests the nearest passing colour', () => {
    const s = suggest(parseColor('#777777')!, parseColor('#ffffff')!, 4.5)!;
    expect(r(s, '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(s).toBe('#767676');
    expect(suggest(parseColor('#000')!, parseColor('#fff')!, 7)).toBe('#000000');
    expect(suggest(parseColor('#888')!, parseColor('#808080')!, 21)).toBeNull();
  });
});
