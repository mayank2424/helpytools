import { describe, it, expect } from 'vitest';
import { pickMimeType, peakDb, meterFill, elapsed } from './logic';

describe('recorder helpers', () => {
  it('prefers WebM Opus, then OGG, then MP4', () => {
    expect(pickMimeType(() => true).ext).toBe('webm');
    expect(pickMimeType((t) => t.startsWith('audio/mp4')).ext).toBe('m4a');
    expect(pickMimeType(() => false)).toEqual({ mime: '', ext: 'webm', label: 'browser default' });
  });
  it('meters levels', () => {
    expect(peakDb(new Float32Array([0, 0.5, -1]))).toBe(0);
    expect(peakDb(new Float32Array([0.1]))).toBeCloseTo(-20, 6);
    expect(peakDb(new Float32Array(4))).toBe(-90);
    expect(meterFill(0)).toBe(1);
    expect(meterFill(-30)).toBe(0.5);
    expect(meterFill(-90)).toBe(0);
  });
  it('formats elapsed time', () => {
    expect(elapsed(0)).toBe('0:00.0');
    expect(elapsed(65432)).toBe('1:05.4');
  });
});
