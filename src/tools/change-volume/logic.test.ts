import { describe, it, expect } from 'vitest';
import { plannedGain, predictPeak } from './logic';

describe('volume planning', () => {
  it('gain mode applies the value as is', () => {
    expect(plannedGain('gain', 6, -3, -20)).toBe(6);
  });
  it('peak mode brings the peak to the target', () => {
    expect(plannedGain('peak', -1, -6, -20)).toBe(5);
    expect(plannedGain('peak', -1, -Infinity, -Infinity)).toBeNull();
  });
  it('loudness mode reaches the LUFS target unless the ceiling stops it', () => {
    expect(plannedGain('loudness', -14, -10, -20)).toBe(6);
    expect(plannedGain('loudness', -14, -3, -20, -1)).toBe(2);
    expect(plannedGain('loudness', -14, -3, -Infinity)).toBeNull();
  });
  it('predicts clipping', () => {
    expect(predictPeak(-3, 6)).toEqual({ peakDb: 3, clips: true });
    expect(predictPeak(-3, 3).clips).toBe(false);
  });
});
