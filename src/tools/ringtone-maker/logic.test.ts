import { describe, it, expect } from 'vitest';
import { clampClip, MAX_RINGTONE_SECONDS } from './logic';

describe('ringtone clip', () => {
  it('limits to 40 seconds', () => {
    expect(MAX_RINGTONE_SECONDS).toBe(40);
    expect(clampClip(10, 90, 200)).toEqual({ start: 10, end: 50 });
    expect(clampClip(0, 20, 15)).toEqual({ start: 0, end: 15 });
    expect(clampClip(-5, 10, 15)).toEqual({ start: 0, end: 10 });
  });
});
