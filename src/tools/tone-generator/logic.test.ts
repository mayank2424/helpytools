import { describe, it, expect } from 'vitest';
import { sliderToFreq, freqToSlider, sweepFreq, renderTone } from './logic';
import { zeroCrossingFreq } from '../convert-audio/dsp';
import { powerSpectrum } from '../convert-audio/fft';

describe('tone generator', () => {
  it('maps the slider on a log scale', () => {
    expect(sliderToFreq(0)).toBeCloseTo(20, 6);
    expect(sliderToFreq(1000)).toBeCloseTo(20000, 3);
    expect(sliderToFreq(500)).toBeCloseTo(632.46, 1);
    expect(freqToSlider(440)).toBeCloseTo(447.48, 1);
  });
  it('sweeps linearly or logarithmically', () => {
    expect(sweepFreq(5, 100, 1100, 10, false)).toBe(600);
    expect(sweepFreq(5, 100, 10000, 10, true)).toBeCloseTo(1000, 6);
    expect(sweepFreq(20, 100, 1000, 10, true)).toBe(1000);
  });
  it('renders every waveform at the right pitch and level', () => {
    for (const wave of ['sine', 'square', 'sawtooth', 'triangle'] as const) {
      const x = renderTone({ wave, freq: 440, seconds: 1, sampleRate: 48000, amp: 0.5 });
      expect(x.length).toBe(48000);
      const spec = powerSpectrum(x, 8192);
      let best = 0; for (let k = 1; k < spec.length; k++) if (spec[k] > spec[best]) best = k;
      expect(Math.abs((best * 48000) / 8192 - 440)).toBeLessThan(6);
      let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v));
      expect(pk).toBeLessThan(0.6);
      expect(pk).toBeGreaterThan(0.45);
    }
    expect(zeroCrossingFreq(renderTone({ wave: 'sine', freq: 1000, seconds: 1, sampleRate: 44100, amp: 0.3 }), 44100)).toBeCloseTo(1000, 0);
  });
});
