import { describe, it, expect } from 'vitest';
import { targetSize, parseDim, presetById } from './logic';
import { centeredRatioBox, rotatedSize, coverCrop } from '../convert-image/geometry';

describe('resize maths', () => {
  it('exact sizes with and without ratio', () => {
    expect(targetSize(4000, 3000, { mode: 'exact', width: 800, keepRatio: true })).toEqual({ width: 800, height: 600 });
    expect(targetSize(4000, 3000, { mode: 'exact', height: 300, keepRatio: true })).toEqual({ width: 400, height: 300 });
    expect(targetSize(4000, 3000, { mode: 'exact', width: 800, height: 800, keepRatio: true })).toEqual({ width: 800, height: 600 });
    expect(targetSize(4000, 3000, { mode: 'exact', width: 800, height: 800, keepRatio: false })).toEqual({ width: 800, height: 800 });
    expect(targetSize(4000, 3000, { mode: 'exact', keepRatio: true })).toEqual({ width: 4000, height: 3000 });
  });
  it('percent, longest side and no enlarging', () => {
    expect(targetSize(640, 480, { mode: 'percent', percent: 50 })).toEqual({ width: 320, height: 240 });
    expect(targetSize(480, 640, { mode: 'long', long: 320 })).toEqual({ width: 240, height: 320 });
    expect(targetSize(640, 480, { mode: 'long', long: 2000 }, true)).toEqual({ width: 640, height: 480 });
    expect(targetSize(640, 480, { mode: 'percent', percent: 200 }, true)).toEqual({ width: 640, height: 480 });
  });
  it('cover and contain', () => {
    expect(targetSize(640, 480, { mode: 'cover', width: 1080, height: 1080 })).toEqual({ width: 1080, height: 1080 });
    expect(targetSize(640, 480, { mode: 'contain', width: 1080, height: 1080 })).toEqual({ width: 1080, height: 810 });
    expect(coverCrop(640, 480, 1080, 1080)).toEqual({ x: 80, y: 0, width: 480, height: 480 });
  });
  it('centred ratio boxes and rotated sizes', () => {
    expect(centeredRatioBox(1000, 500, 1)).toEqual({ x: 250, y: 0, width: 500, height: 500 });
    expect(centeredRatioBox(1000, 500, 4)).toEqual({ x: 0, y: 125, width: 1000, height: 250 });
    expect(rotatedSize(640, 480, 90)).toEqual({ width: 480, height: 640 });
    expect(rotatedSize(100, 100, 45)).toEqual({ width: 141, height: 141 });
  });
  it('parses dimensions', () => {
    expect(parseDim('800')).toBe(800);
    expect(parseDim(' 12.6 ')).toBe(13);
    expect(parseDim('')).toBeNull();
    expect(parseDim('-3')).toBeNull();
    expect(parseDim('99999')).toBe(20000);
    expect(presetById('story').height).toBe(1920);
  });
});
