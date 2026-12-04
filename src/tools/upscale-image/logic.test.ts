import { describe, it, expect } from 'vitest';
import { planTiles, outputSize, extractTile, placeTile, hasAlpha, type Tile } from './logic';

describe('upscale tiling', () => {
  it('plans tiles that cover the picture exactly once', () => {
    const t = planTiles(300, 130, 128, 16);
    expect(t.map((x) => [x.x, x.y, x.w, x.h])).toEqual([[0, 0, 128, 128], [128, 0, 128, 128], [256, 0, 44, 128], [0, 128, 128, 2], [128, 128, 128, 2], [256, 128, 44, 2]]);
    expect(t[4].sx).toBe(112);
    expect(t[4].sy).toBe(112);
    expect(t.reduce((n, x) => n + x.w * x.h, 0)).toBe(300 * 130);
  });
  it('checks the output size', () => {
    expect(outputSize(96, 64, 2)).toEqual({ width: 192, height: 128, problem: null });
    expect(outputSize(2048, 2048, 2).problem).toBeNull();
    expect(outputSize(2048, 2048, 4).problem).toBe('At 4x this picture would be 8192 by 8192 pixels (67.1 megapixels). The limit is 16.8 megapixels of output, so pick 2x or use a smaller picture.');
  });
  it('extracts planar RGB with clamped edges', () => {
    // 2 x 1 picture: red, blue.
    const px = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]);
    const t = extractTile(px, 2, 1, -1, 0, 4);
    // Row 0: x = -1 clamps to red, then red, blue, blue (x = 2 clamps).
    expect(Array.from(t.slice(0, 4))).toEqual([1, 1, 0, 0]);
    expect(Array.from(t.slice(32, 36))).toEqual([0, 0, 1, 1]);
    // Rows below repeat the only row.
    expect(Array.from(t.slice(12, 16))).toEqual([1, 1, 0, 0]);
  });
  it('places the core of an upscaled tile', () => {
    const scale = 2, overlap = 1, size = 4, out = size * scale;
    const plane = out * out;
    const tile = new Float32Array(3 * plane).fill(0);
    // A 2 x 2 core with overlap 1 is a 4 x 4 input and an 8 x 8 output; its core is rows and columns 2 to 5.
    for (let y = 2; y < 6; y++) for (let x = 2; x < 6; x++) tile[y * out + x] = 1;
    const dst = new Uint8ClampedArray(4 * 4 * 4);
    const t: Tile = { x: 0, y: 0, w: 2, h: 2, sx: -1, sy: -1 };
    placeTile(dst, 4, tile, out, t, scale, overlap);
    expect(Array.from(dst.slice(0, 4))).toEqual([255, 0, 0, 255]);
    expect(Array.from(dst.slice(60, 64))).toEqual([255, 0, 0, 255]);
  });
  it('detects transparency', () => {
    expect(hasAlpha(new Uint8ClampedArray([1, 2, 3, 255]))).toBe(false);
    expect(hasAlpha(new Uint8ClampedArray([1, 2, 3, 255, 0, 0, 0, 10]))).toBe(true);
  });
});
