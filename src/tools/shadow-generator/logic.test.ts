import { describe, it, expect } from 'vitest';
import { layerCss, shadowCss, shadowValue, type Layer } from './logic';

const L = (p: Partial<Layer>): Layer => ({ x: 0, y: 4, blur: 12, spread: 0, color: '#000000', opacity: 20, inset: false, ...p });

describe('shadow generator', () => {
  it('formats a layer', () => {
    expect(layerCss(L({}))).toBe('0 4px 12px 0 rgba(0, 0, 0, 0.2)');
    expect(layerCss(L({ x: -2.5, inset: true, color: '#b45f06', opacity: 50, spread: 1 }))).toBe('inset -2.5px 4px 12px 1px rgba(180, 95, 6, 0.5)');
    expect(layerCss(L({ color: 'rgba(0,0,0,0.5)', opacity: 50 }))).toBe('0 4px 12px 0 rgba(0, 0, 0, 0.25)');
  });
  it('layers several shadows', () => {
    expect(shadowValue([])).toBe('none');
    expect(shadowCss([L({ y: 1, blur: 2, opacity: 12 }), L({ y: 8, blur: 24, opacity: 18 })]))
      .toBe('box-shadow:\n  0 1px 2px 0 rgba(0, 0, 0, 0.12),\n  0 8px 24px 0 rgba(0, 0, 0, 0.18);');
    expect(shadowCss([L({})])).toBe('box-shadow: 0 4px 12px 0 rgba(0, 0, 0, 0.2);');
  });
  it('rejects bad values with plain sentences', () => {
    expect(() => layerCss(L({ blur: -1 }), 2)).toThrow('Layer 2: blur cannot be negative.');
    expect(() => layerCss(L({ y: NaN }))).toThrow('Layer 1: Y offset must be a number.');
    expect(() => layerCss(L({ opacity: 120 }))).toThrow('Layer 1: opacity must be from 0 to 100.');
    expect(() => layerCss(L({ color: 'nah' }))).toThrow('Layer 1: "nah" is not a colour.');
  });
});
