import { describe, it, expect } from 'vitest';
import { prepareSvg, lengthToPx, outputSize } from './logic';

describe('svg sizing', () => {
  it('reads lengths in units', () => {
    expect(lengthToPx('120')).toBe(120);
    expect(lengthToPx('72pt')).toBe(96);
    expect(lengthToPx('1in')).toBe(96);
    expect(lengthToPx('25.4mm')).toBeCloseTo(96);
    expect(lengthToPx('100%')).toBeNull();
    expect(lengthToPx('2em')).toBeNull();
  });
  it('uses width and height, or the viewBox', () => {
    const a = prepareSvg('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" viewBox="0 0 12 8"></svg>')!;
    expect([a.width, a.height]).toEqual([120, 80]);
    const b = prepareSvg('<svg viewBox="0 0 64 32"><rect/></svg>')!;
    expect([b.width, b.height]).toEqual([64, 32]);
    expect(b.svg).toBe('<svg width="64" height="32" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 32"><rect/></svg>');
    const c = prepareSvg('<svg width="200" viewBox="0 0 100 50"></svg>')!;
    expect([c.width, c.height]).toEqual([200, 100]);
    const d = prepareSvg('<svg width="100%" height="100%" viewBox="0,0,30,10"/>')!;
    expect([d.width, d.height]).toEqual([30, 10]);
    expect(prepareSvg('<svg></svg>')!.width).toBe(300);
  });
  it('rejects text that is not SVG', () => {
    expect(prepareSvg('hello')).toBeNull();
    expect(prepareSvg('<svg width="10"')).toBeNull();
  });
  it('computes output sizes', () => {
    expect(outputSize(120, 80, { mode: 'scale', scale: 2 })).toEqual({ width: 240, height: 160 });
    expect(outputSize(120, 80, { mode: 'width', width: 600 })).toEqual({ width: 600, height: 400 });
  });
});
