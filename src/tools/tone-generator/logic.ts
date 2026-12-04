/** Tone generator maths: log frequency slider, sweeps and band-limited waveforms for file export. */

export type Wave = 'sine' | 'square' | 'sawtooth' | 'triangle';
export const MIN_HZ = 20;
export const MAX_HZ = 20000;

/** Slider position 0..1000 to frequency on a log scale (20 Hz to 20 kHz), and back. */
export const sliderToFreq = (v: number) => MIN_HZ * (MAX_HZ / MIN_HZ) ** (v / 1000);
export const freqToSlider = (f: number) => (1000 * Math.log(f / MIN_HZ)) / Math.log(MAX_HZ / MIN_HZ);

/** Instantaneous frequency of a sweep at time t (linear or logarithmic). */
export function sweepFreq(t: number, f0: number, f1: number, seconds: number, log: boolean): number {
  const r = Math.min(1, Math.max(0, t / seconds));
  return log ? f0 * (f1 / f0) ** r : f0 + (f1 - f0) * r;
}

// PolyBLEP correction for band-limited steps (removes most aliasing from square and sawtooth).
function blep(t: number, dt: number): number {
  if (t < dt) { const x = t / dt; return x + x - x * x - 1; }
  if (t > 1 - dt) { const x = (t - 1) / dt; return x * x + x + x + 1; }
  return 0;
}

/** Render a tone (or a sweep) to a mono buffer at `amp` peak. */
export function renderTone(opts: { wave: Wave; freq: number; seconds: number; sampleRate: number; amp: number; sweepTo?: number; sweepLog?: boolean }): Float32Array {
  const { wave, seconds, sampleRate: sr, amp } = opts;
  const n = Math.round(seconds * sr);
  const out = new Float32Array(n);
  let phase = 0;
  let tri = 0;
  for (let i = 0; i < n; i++) {
    const f = opts.sweepTo ? sweepFreq(i / sr, opts.freq, opts.sweepTo, seconds, !!opts.sweepLog) : opts.freq;
    const dt = f / sr;
    let v: number;
    switch (wave) {
      case 'sine': v = Math.sin(2 * Math.PI * phase); break;
      case 'sawtooth': v = 2 * phase - 1 - blep(phase, dt); break;
      case 'square':
      case 'triangle': {
        let sq = phase < 0.5 ? 1 : -1;
        sq += blep(phase, dt);
        sq -= blep((phase + 0.5) % 1, dt);
        if (wave === 'square') v = sq;
        else { tri = dt * 4 * sq + (1 - dt * 0.05) * tri; v = tri; }
        break;
      }
    }
    out[i] = amp * v;
    phase += dt;
    if (phase >= 1) phase -= 1;
  }
  // Short fades so the file starts and ends without a click.
  const f = Math.min(n >> 1, Math.round(0.005 * sr));
  for (let i = 0; i < f; i++) { out[i] *= i / f; out[n - 1 - i] *= i / f; }
  if (wave === 'triangle') {
    // Leaky integration loses a little level; scale back to the requested peak.
    let pk = 0; for (let i = f; i < n - f; i++) pk = Math.max(pk, Math.abs(out[i]));
    if (pk > 0) for (let i = 0; i < n; i++) out[i] *= amp / pk;
  }
  return out;
}

export const dbToGain = (db: number) => 10 ** (db / 20);
