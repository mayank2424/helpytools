import { describe, it, expect } from 'vitest';
import { frameSize, fitRect, delayCs, writtenMs, cycleMs, loopCounts } from './logic';

describe('gif maker', () => {
  it('sizes frames from the first image', () => {
    expect(frameSize({ w: 640, h: 480 }, 320)).toEqual({ w: 320, h: 240 });
    expect(frameSize({ w: 64, h: 64 }, 'orig')).toEqual({ w: 64, h: 64 });
    expect(frameSize({ w: 900, h: 260 }, 480)).toEqual({ w: 480, h: 139 });
  });
  it('fits images', () => {
    expect(fitRect(200, 100, 100, 100, 'contain')).toEqual({ x: 0, y: 25, w: 100, h: 50 });
    expect(fitRect(200, 100, 100, 100, 'cover')).toEqual({ x: -50, y: 0, w: 200, h: 100 });
    expect(fitRect(200, 100, 100, 100, 'stretch')).toEqual({ x: 0, y: 0, w: 100, h: 100 });
  });
  it('rounds delays to hundredths with a 20 ms floor', () => {
    expect(delayCs(500)).toBe(50);
    expect(delayCs(16)).toBe(2);
    expect(delayCs(0)).toBe(2);
    expect(writtenMs(125)).toBe(130);
    expect(cycleMs([500, 500, 16])).toBe(1020);
  });
  it('maps loops', () => {
    expect(loopCounts('forever')).toEqual({ gif: 0, webp: 0 });
    expect(loopCounts('once')).toEqual({ gif: -1, webp: 1 });
    expect(loopCounts(3)).toEqual({ gif: 2, webp: 3 });
    expect(loopCounts(1)).toEqual({ gif: -1, webp: 1 });
  });
});
