/**
 * Pure audio processing used by the audio tools: slicing, fades, gain, loudness, resampling, mixing,
 * joining and time stretching. Works on planar Float32 channels. No DOM, so it runs in workers and tests.
 */

export interface Pcm { sampleRate: number; channels: Float32Array[] }

export const frames = (p: Pcm) => (p.channels[0] ? p.channels[0].length : 0);
export const durationOf = (p: Pcm) => frames(p) / p.sampleRate;

export const dbToGain = (db: number) => 10 ** (db / 20);
export const gainToDb = (g: number) => (g > 0 ? 20 * Math.log10(g) : -Infinity);

/** Copy of the frames between two times (seconds), clamped to the audio. */
export function slice(p: Pcm, start: number, end: number): Pcm {
  const n = frames(p);
  const a = Math.max(0, Math.min(n, Math.round(start * p.sampleRate)));
  const b = Math.max(a, Math.min(n, Math.round(end * p.sampleRate)));
  return { sampleRate: p.sampleRate, channels: p.channels.map((c) => c.slice(a, b)) };
}

/** Remove the frames between two times and join the rest with a short crossfade to avoid a click. */
export function cut(p: Pcm, start: number, end: number, crossfadeSec = 0.01): Pcm {
  const head = slice(p, 0, start);
  const tail = slice(p, end, durationOf(p));
  return concat([head, tail], { crossfade: Math.min(crossfadeSec, durationOf(head) / 2, durationOf(tail) / 2) });
}

export type FadeCurve = 'linear' | 'equal-power' | 'exponential' | 's-curve';

export const FADE_CURVES: { value: FadeCurve; label: string; hint: string }[] = [
  { value: 'linear', label: 'Linear', hint: 'Volume changes at a steady rate.' },
  { value: 'exponential', label: 'Exponential', hint: 'Even steps in decibels, so it sounds smooth to the ear.' },
  { value: 'equal-power', label: 'Equal power', hint: 'Quick start, gentle end. Best for crossfades.' },
  { value: 's-curve', label: 'S-curve', hint: 'Gentle at both ends, faster in the middle.' },
];

/** Fade-in gain for t in [0, 1]: 0 at the start, 1 at the end. */
export function fadeGain(t: number, curve: FadeCurve): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  switch (curve) {
    case 'equal-power': return Math.sin((t * Math.PI) / 2);
    case 's-curve': return (1 - Math.cos(Math.PI * t)) / 2;
    case 'exponential': {
      // 60 dB range, mapped so it reaches exactly 0 at t = 0.
      const floor = 1e-3;
      return (10 ** ((-60 * (1 - t)) / 20) - floor) / (1 - floor);
    }
    default: return t;
  }
}

/** Apply a fade in over the first `inSec` and a fade out over the last `outSec`, in place. */
export function applyFades(p: Pcm, inSec: number, outSec: number, curve: FadeCurve = 'linear'): Pcm {
  const n = frames(p);
  const fi = Math.min(n, Math.round(Math.max(0, inSec) * p.sampleRate));
  const fo = Math.min(n, Math.round(Math.max(0, outSec) * p.sampleRate));
  for (const c of p.channels) {
    for (let i = 0; i < fi; i++) c[i] *= fadeGain(i / fi, curve);
    for (let i = 0; i < fo; i++) c[n - 1 - i] *= fadeGain(i / fo, curve);
  }
  return p;
}

export function applyGain(p: Pcm, gain: number): Pcm {
  if (gain === 1) return p;
  for (const c of p.channels) for (let i = 0; i < c.length; i++) c[i] *= gain;
  return p;
}

/** Highest absolute sample value (1 = 0 dBFS). */
export function peak(p: Pcm): number {
  let m = 0;
  for (const c of p.channels) for (let i = 0; i < c.length; i++) { const v = Math.abs(c[i]); if (v > m) m = v; }
  return m;
}

/** Count samples that would clip (|x| > 1) after applying a gain. */
export function clippedSamples(p: Pcm, gain = 1): number {
  let n = 0;
  for (const c of p.channels) for (let i = 0; i < c.length; i++) if (Math.abs(c[i] * gain) > 1) n++;
  return n;
}

/** Biquad coefficients [b0, b1, b2, a1, a2] normalised by a0. */
type Biquad = [number, number, number, number, number];

/**
 * K-weighting filters of ITU-R BS.1770-4, derived for any sample rate from the analogue prototypes.
 * At 48 kHz they match the coefficients printed in the standard.
 */
export function kWeighting(rate: number): [Biquad, Biquad] {
  // Coefficients from the analogue prototypes as in libebur128 (Brecht De Man's derivation).
  const shelf = (() => {
    const f0 = 1681.974450955533; const G = 3.999843853973347; const Q = 0.7071752369554196;
    const K = Math.tan((Math.PI * f0) / rate);
    const Vh = 10 ** (G / 20); const Vb = Vh ** 0.4996667741545416;
    const a0 = 1 + K / Q + K * K;
    return [(Vh + (Vb * K) / Q + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q + K * K) / a0, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0] as Biquad;
  })();
  const hp = (() => {
    const f0 = 38.13547087602444; const Q = 0.5003270373238773;
    const K = Math.tan((Math.PI * f0) / rate);
    const a0 = 1 + K / Q + K * K;
    return [1, -2, 1, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0] as Biquad;
  })();
  return [shelf, hp];
}

function filter(x: ArrayLike<number>, f: Biquad): Float64Array {
  const [b0, b1, b2, a1, a2] = f;
  const y = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}

/**
 * Integrated loudness in LUFS per ITU-R BS.1770-4 / EBU R 128: K-weighting, 400 ms blocks with 75% overlap,
 * an absolute gate at -70 LUFS and a relative gate 10 LU below. Channels are weighted 1.0 (mono and stereo),
 * so a mono file is measured as one channel. Returns -Infinity for silence or audio shorter than 400 ms.
 */
export function integratedLoudness(p: Pcm): number {
  const rate = p.sampleRate;
  const n = frames(p);
  const block = Math.round(0.4 * rate);
  const step = Math.round(0.1 * rate);
  if (n < block) return -Infinity;
  const [shelf, hp] = kWeighting(rate);
  const weighted = p.channels.map((c) => {
    const y = filter(filter(c, shelf), hp);
    // Prefix sums of squares for fast block means.
    const ps = new Float64Array(y.length + 1);
    for (let i = 0; i < y.length; i++) ps[i + 1] = ps[i] + y[i] * y[i];
    return ps;
  });
  const z: number[] = [];
  for (let s = 0; s + block <= n; s += step) {
    let sum = 0;
    for (const ps of weighted) sum += (ps[s + block] - ps[s]) / block;
    z.push(sum);
  }
  const L = (ms: number) => -0.691 + 10 * Math.log10(ms);
  const abs = z.filter((v) => L(v) > -70);
  if (!abs.length) return -Infinity;
  const meanAbs = abs.reduce((a, b) => a + b, 0) / abs.length;
  const rel = L(meanAbs) - 10;
  const gated = abs.filter((v) => L(v) > rel);
  if (!gated.length) return -Infinity;
  return L(gated.reduce((a, b) => a + b, 0) / gated.length);
}

/** Reverse in place. */
export function reverse(p: Pcm): Pcm {
  for (const c of p.channels) c.reverse();
  return p;
}

/** Mix to `n` channels: down to mono averages, up from mono copies, otherwise keeps the first n or pads with copies. */
export function toChannels(p: Pcm, n: number): Pcm {
  const have = p.channels.length;
  if (have === n) return p;
  if (n === 1) {
    const m = new Float32Array(frames(p));
    for (const c of p.channels) for (let i = 0; i < m.length; i++) m[i] += c[i] / have;
    return { sampleRate: p.sampleRate, channels: [m] };
  }
  const out: Float32Array[] = [];
  for (let i = 0; i < n; i++) out.push(i < have ? p.channels[i] : p.channels[have === 1 ? 0 : i % have].slice());
  return { sampleRate: p.sampleRate, channels: out };
}

// Windowed sinc resampler with a precomputed kernel table (Blackman window, 32 zero crossings each side).
const ZC = 32;
const PHASES = 512;
let kernelTable: Float32Array | null = null;
function kernel(): Float32Array {
  if (kernelTable) return kernelTable;
  const len = ZC * PHASES + 2;
  const t = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const x = i / PHASES; // in zero crossings
    const s = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
    const r = Math.min(1, x / ZC);
    const w = 0.42 + 0.5 * Math.cos(Math.PI * r) + 0.08 * Math.cos(2 * Math.PI * r); // Blackman, 1 at centre, 0 at edge
    t[i] = s * w;
  }
  kernelTable = t;
  return t;
}

/** Resample one channel by the ratio outRate / inRate with a band-limited (anti-aliased) sinc filter. */
export function resampleChannel(x: Float32Array, inRate: number, outRate: number): Float32Array {
  if (inRate === outRate) return x.slice();
  const k = kernel();
  const ratio = outRate / inRate;
  const outLen = Math.max(0, Math.round(x.length * ratio));
  const y = new Float32Array(outLen);
  const cutoff = Math.min(1, ratio) * 0.96;
  const half = ZC / cutoff; // filter half width in input samples
  const scale = cutoff;
  const n = x.length;
  for (let j = 0; j < outLen; j++) {
    const t = j / ratio;
    const lo = Math.max(0, Math.ceil(t - half));
    const hi = Math.min(n - 1, Math.floor(t + half));
    let sum = 0;
    for (let i = lo; i <= hi; i++) {
      const d = Math.abs(t - i) * cutoff * PHASES;
      const di = d | 0;
      if (di >= ZC * PHASES) continue;
      const f = d - di;
      sum += x[i] * (k[di] + (k[di + 1] - k[di]) * f);
    }
    y[j] = sum * scale;
  }
  return y;
}

export function resample(p: Pcm, rate: number): Pcm {
  if (p.sampleRate === rate) return p;
  return { sampleRate: rate, channels: p.channels.map((c) => resampleChannel(c, p.sampleRate, rate)) };
}

/**
 * Join clips in order. Clips are brought to the highest sample rate and channel count first.
 * `gap` inserts silence between clips; `crossfade` overlaps neighbours with an equal-power fade instead.
 */
export function concat(list: Pcm[], opts: { gap?: number; crossfade?: number } = {}): Pcm {
  const clips = list.filter((p) => p.channels.length);
  if (!clips.length) return { sampleRate: 44100, channels: [new Float32Array(0)] };
  const rate = Math.max(...clips.map((p) => p.sampleRate));
  const nch = Math.max(...clips.map((p) => p.channels.length));
  const norm = clips.map((p) => toChannels(resample(p, rate), nch));
  const gapN = Math.max(0, Math.round((opts.gap || 0) * rate));
  const xf = Math.max(0, opts.crossfade || 0);
  const overlaps = norm.slice(1).map((p, i) => Math.min(Math.round(xf * rate), Math.floor(frames(norm[i]) / 2), Math.floor(frames(p) / 2)));
  let total = 0;
  norm.forEach((p, i) => { total += frames(p); if (i > 0) total += overlaps[i - 1] ? -overlaps[i - 1] : gapN; });
  const out = Array.from({ length: nch }, () => new Float32Array(Math.max(0, total)));
  let pos = 0;
  norm.forEach((p, i) => {
    const ov = i > 0 ? overlaps[i - 1] : 0;
    if (i > 0 && !ov) pos += gapN;
    const start = pos - ov;
    const len = frames(p);
    for (let c = 0; c < nch; c++) {
      const src = p.channels[c];
      const dst = out[c];
      for (let s = 0; s < len; s++) {
        let v = src[s];
        if (s < ov) {
          // Equal-power crossfade: the previous clip's tail is faded out over the same span.
          const t = (s + 0.5) / ov;
          v *= Math.sin((t * Math.PI) / 2);
          dst[start + s] = dst[start + s] * Math.cos((t * Math.PI) / 2) + v;
        } else dst[start + s] = v;
      }
    }
    pos = start + len;
  });
  return { sampleRate: rate, channels: out };
}

/**
 * WSOLA time stretch: changes duration by 1 / tempo without changing pitch.
 * 46 ms Hann frames at 50% overlap; each frame is shifted within +/-12 ms to line up with the previous one.
 */
export function timeStretch(p: Pcm, tempo: number): Pcm {
  if (Math.abs(tempo - 1) < 1e-6) return { sampleRate: p.sampleRate, channels: p.channels.map((c) => c.slice()) };
  const rate = p.sampleRate;
  const N = 2 * Math.round((0.046 * rate) / 2);
  const Hs = N / 2;
  const tol = Math.round(0.012 * rate);
  const n = frames(p);
  const outLen = Math.round(n / tempo);
  const nch = p.channels.length;
  // Mono guide signal for alignment.
  const guide = new Float32Array(n);
  for (const c of p.channels) for (let i = 0; i < n; i++) guide[i] += c[i] / nch;
  const win = new Float32Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  const out = Array.from({ length: nch }, () => new Float32Array(outLen + N));
  const norm = new Float32Array(outLen + N);
  const at = (i: number) => (i >= 0 && i < n ? guide[i] : 0);
  const corr = (a: number, b: number, len: number, stride: number) => {
    let s = 0;
    for (let i = 0; i < len; i += stride) s += at(a + i) * at(b + i);
    return s;
  };
  let prev = 0; // input position of the previous frame
  for (let k = 0; k * Hs < outLen; k++) {
    const nominal = Math.round(k * Hs * tempo);
    let pos = nominal;
    if (k > 0) {
      const natural = prev + Hs;
      // Coarse search on every 4th sample, then refine around the best offset.
      let best = 0; let bestV = -Infinity;
      for (let d = -tol; d <= tol; d += 4) { const v = corr(natural, nominal + d, Hs, 4); if (v > bestV) { bestV = v; best = d; } }
      const coarse = best;
      for (let d = coarse - 3; d <= coarse + 3; d++) { if (d < -tol || d > tol) continue; const v = corr(natural, nominal + d, Hs, 1); if (v > bestV) { bestV = v; best = d; } }
      pos = nominal + best;
    }
    const o = k * Hs;
    for (let c = 0; c < nch; c++) {
      const src = p.channels[c]; const dst = out[c];
      for (let i = 0; i < N; i++) { const si = pos + i; if (si >= 0 && si < n) dst[o + i] += src[si] * win[i]; }
    }
    for (let i = 0; i < N; i++) norm[o + i] += win[i];
    prev = pos;
  }
  for (let c = 0; c < nch; c++) {
    const d = out[c];
    for (let i = 0; i < outLen; i++) if (norm[i] > 1e-3) d[i] /= norm[i];
  }
  return { sampleRate: rate, channels: out.map((c) => c.subarray(0, outLen).slice()) };
}

/**
 * Change speed and pitch. `speed` 2 = twice as fast. With `preservePitch`, pitch stays put (time stretch);
 * otherwise pitch moves with speed like a tape. `semitones` shifts pitch further without changing duration.
 */
export function changeSpeed(p: Pcm, speed: number, preservePitch: boolean, semitones = 0): Pcm {
  const pitch = (preservePitch ? 1 : speed) * 2 ** (semitones / 12);
  // Stretch first so that the final varispeed by `pitch` lands on the target duration.
  const tempo = speed / pitch;
  let out = timeStretch(p, tempo);
  if (Math.abs(pitch - 1) > 1e-6) {
    out = { sampleRate: p.sampleRate, channels: out.channels.map((c) => resampleChannel(c, p.sampleRate * pitch, p.sampleRate)) };
  }
  return out;
}

/** Silence of a given length. */
export function silence(sampleRate: number, channels: number, seconds: number): Pcm {
  const n = Math.max(0, Math.round(seconds * sampleRate));
  return { sampleRate, channels: Array.from({ length: channels }, () => new Float32Array(n)) };
}

/** A sine tone (for tests and the tone generator's file export). */
export function sine(freq: number, seconds: number, sampleRate: number, amp = 0.5): Pcm {
  const n = Math.round(seconds * sampleRate);
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) c[i] = amp * Math.sin((2 * Math.PI * freq * i) / sampleRate);
  return { sampleRate, channels: [c] };
}

/** Estimate the dominant frequency by counting positive zero crossings (for tests and sanity checks). */
export function zeroCrossingFreq(x: Float32Array, sampleRate: number): number {
  let crossings = 0; let first = -1; let last = -1;
  for (let i = 1; i < x.length; i++) {
    if (x[i - 1] < 0 && x[i] >= 0) { const t = i - 1 + -x[i - 1] / (x[i] - x[i - 1]); if (first < 0) first = t; last = t; crossings++; }
  }
  return crossings > 1 ? ((crossings - 1) * sampleRate) / (last - first) : 0;
}
