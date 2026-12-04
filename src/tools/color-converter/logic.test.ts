import { describe, it, expect } from 'vitest';
import { parseColor, formats, luminance, over, toHex } from './logic';

const f = (s: string) => formats(parseColor(s)!);

describe('color converter', () => {
  it('converts hex to every format', () => {
    expect(f('#ff6347')).toEqual({ hex: '#ff6347', rgb: 'rgb(255, 99, 71)', hsl: 'hsl(9.1, 100%, 63.9%)', oklch: 'oklch(69.62% 0.1955 32.32)', name: 'tomato' });
    expect(f('#f00').oklch).toBe('oklch(62.8% 0.2577 29.23)');
    expect(f('rebeccapurple')).toEqual({ hex: '#663399', rgb: 'rgb(102, 51, 153)', hsl: 'hsl(270, 50%, 40%)', oklch: 'oklch(44.03% 0.1603 303.37)', name: 'rebeccapurple' });
    expect(f('white').oklch).toBe('oklch(100% 0 0)');
    expect(f('black').hsl).toBe('hsl(0, 0%, 0%)');
  });
  it('parses short hex, alpha hex and modern syntax', () => {
    expect(f('#abc').hex).toBe('#aabbcc');
    expect(f('#11223344')).toEqual({ hex: '#11223344', rgb: 'rgba(17, 34, 51, 0.267)', hsl: 'hsla(210, 50%, 13.3%, 0.267)', oklch: 'oklch(24.62% 0.0398 249.73 / 0.267)', name: null });
    expect(f('rgb(0 128 255 / 50%)').hex).toBe('#0080ff80');
    expect(f('rgba(0, 128, 255, 0.5)').rgb).toBe('rgba(0, 128, 255, 0.5)');
    expect(f('hsl(210, 50%, 40%)').hex).toBe('#336699');
    expect(f('hsl(0.5turn 100% 50%)').hex).toBe('#00ffff');
    expect(f('ff6347').hex).toBe('#ff6347');
    expect(f('transparent').hex).toBe('#00000000');
  });
  it('round trips oklch and flags out of gamut', () => {
    expect(f('oklch(70% 0.1 200)')).toMatchObject({ hex: '#40b1b7', oklch: 'oklch(70% 0.1 200)' });
    expect(f('oklch(0.4403 0.1603 303.37)').hex).toBe('#663399');
    expect(parseColor('oklch(0.9 0.37 145)')!.clipped).toBe(true);
    expect(parseColor('oklch(0.7 0.1 200)')!.clipped).toBe(false);
  });
  it('rejects things that are not colours', () => {
    for (const s of ['', 'blurple', '#12', '#ggg', 'rgb(1,2)', 'rgb(1, 2, 3, 4, 5)', 'hsl(a, b, c)', 'rgb(1,2,3 / 0.5)']) expect(parseColor(s), s).toBeNull();
  });
  it('luminance and compositing', () => {
    expect(luminance(parseColor('#fff')!)).toBe(1);
    expect(luminance(parseColor('#000')!)).toBe(0);
    expect(toHex(over(parseColor('rgba(0,0,0,0.5)')!, parseColor('#fff')!))).toBe('#808080');
  });
});
