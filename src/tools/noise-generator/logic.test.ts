import { describe, it, expect } from 'vitest';
import { renderNoise, countdown, slope } from './logic';
import { powerSpectrum } from '../convert-audio/fft';

const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

/** Spectral slope in dB per octave between 200 Hz and 6.4 kHz at 44.1 kHz. */
function dbPerOctave(x: Float32Array, sr = 44100): number {
  const size = 8192;
  const spec = powerSpectrum(x, size);
  const xs: number[] = []; const ys: number[] = [];
  for (let f = 200; f <= 6400; f *= 2 ** 0.5) {
    const k0 = Math.round((f / 1.1) * size / sr); const k1 = Math.round((f * 1.1) * size / sr);
    let s = 0; for (let k = k0; k <= k1; k++) s += spec[k];
    xs.push(Math.log2(f)); ys.push(10 * Math.log10(s / (k1 - k0 + 1)));
  }
  return slope(xs, ys);
}

describe('noise colours', () => {
  const n = 44100 * 20;
  it('white noise is flat', () => { expect(Math.abs(dbPerOctave(renderNoise('white', n, seeded(1))))).toBeLessThan(0.3); });
  it('pink noise falls 3 dB per octave', () => { expect(dbPerOctave(renderNoise('pink', n, seeded(2)))).toBeCloseTo(-3, 0); });
  it('brown noise falls 6 dB per octave', () => { expect(dbPerOctave(renderNoise('brown', n, seeded(3)))).toBeCloseTo(-6, 0); });
  it('stays within full scale', () => {
    for (const c of ['white', 'pink', 'brown'] as const) {
      const x = renderNoise(c, n, seeded(4));
      let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v));
      expect(pk).toBeLessThanOrEqual(1);
    }
  });
});

describe('countdown', () => {
  it('formats', () => {
    expect(countdown(65000)).toBe('1:05');
    expect(countdown(3600000)).toBe('1:00:00');
    expect(countdown(-5)).toBe('0:00');
  });
});
