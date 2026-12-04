import { describe, it, expect } from 'vitest';
import { parseHex, flatten, clearShare, sizeProblem } from './logic';

describe('remove-background logic', () => {
  it('parses hex colours', () => {
    expect(parseHex('#ffffff')).toEqual([255, 255, 255]);
    expect(parseHex('#0a0')).toEqual([0, 170, 0]);
    expect(parseHex('red')).toBeNull();
  });
  it('flattens onto a colour', () => {
    const px = new Uint8ClampedArray([200, 100, 0, 255, 200, 100, 0, 0, 200, 100, 0, 128]);
    expect(Array.from(flatten(px, [0, 0, 255]))).toEqual([200, 100, 0, 255, 0, 0, 255, 255, 100, 50, 127, 255]);
  });
  it('measures the see-through share', () => {
    expect(clearShare(new Uint8ClampedArray([0, 0, 0, 0, 0, 0, 0, 255, 0, 0, 0, 127, 0, 0, 0, 128]))).toBe(0.5);
  });
  it('refuses huge pictures', () => {
    expect(sizeProblem(4000, 3000)).toBeNull();
    expect(sizeProblem(8000, 6000)).toBe('This picture is 8000 by 6000 pixels (48.0 megapixels). The limit is 40 megapixels, so resize it first.');
  });
});
