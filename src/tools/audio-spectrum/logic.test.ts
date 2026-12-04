import { describe, it, expect } from 'vitest';
import { binFreq, peakFrequency, logX, logF, fmtHz } from './logic';
import { fft } from '../convert-audio/fft';

describe('spectrum maths', () => {
  it('maps bins to Hz', () => { expect(binFreq(10, 48000, 4096)).toBeCloseTo(117.1875, 6); });
  it('finds an off-bin peak to within a fraction of a bin', () => {
    const n = 8192; const sr = 48000; const f = 1234.5;
    const re = new Float64Array(n); const im = new Float64Array(n);
    for (let i = 0; i < n; i++) re[i] = Math.sin((2 * Math.PI * f * i) / sr) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
    fft(re, im);
    const db = new Float32Array(n / 2);
    for (let k = 0; k < n / 2; k++) db[k] = 20 * Math.log10(Math.hypot(re[k], im[k]) / n + 1e-12);
    const p = peakFrequency(db, sr, n)!;
    expect(Math.abs(p.freq - f)).toBeLessThan(sr / n / 4);
    expect(peakFrequency(new Float32Array(4096).fill(-120), sr, 8192)).toBeNull();
  });
  it('log axis round trips', () => {
    expect(logX(20)).toBe(0); expect(logX(20000)).toBe(1);
    expect(logF(logX(1000))).toBeCloseTo(1000, 6);
    expect(fmtHz(440)).toBe('440 Hz'); expect(fmtHz(1250)).toBe('1.25 kHz'); expect(fmtHz(55.5)).toBe('55.5 Hz');
  });
});
