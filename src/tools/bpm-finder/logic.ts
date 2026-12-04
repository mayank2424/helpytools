/**
 * Tempo estimation: spectral-flux onset strength, then autocorrelation of the onset envelope scored over
 * the first eight multiples of each candidate period, weighted gently towards 120 BPM.
 */
import { fft } from '../convert-audio/fft';
import { resampleChannel } from '../convert-audio/dsp';

export interface BpmResult { bpm: number; confidence: number; alternatives: number[]; envelopeRate: number }

const RATE = 11025;
const N = 1024;
const HOP = 128;

/** Onset strength envelope (one value per hop) of a mono signal. */
export function onsetEnvelope(x: Float32Array, sampleRate: number): { env: Float32Array; rate: number } {
  const y = sampleRate === RATE ? x : resampleChannel(x, sampleRate, RATE);
  const frames = Math.max(0, Math.floor((y.length - N) / HOP) + 1);
  const env = new Float32Array(frames);
  const win = new Float64Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  const re = new Float64Array(N); const im = new Float64Array(N);
  let prev = new Float64Array(N / 2);
  let cur = new Float64Array(N / 2);
  for (let f = 0; f < frames; f++) {
    const o = f * HOP;
    for (let i = 0; i < N; i++) { re[i] = y[o + i] * win[i]; im[i] = 0; }
    fft(re, im);
    let flux = 0;
    for (let k = 1; k < N / 2; k++) {
      cur[k] = Math.log1p(100 * Math.hypot(re[k], im[k]));
      const d = cur[k] - prev[k];
      if (d > 0) flux += d;
    }
    env[f] = f ? flux : 0;
    const t = prev; prev = cur; cur = t;
  }
  // Remove the slowly varying part and keep positive peaks.
  const w = 32;
  const out = new Float32Array(frames);
  let sum = 0;
  for (let i = 0; i < frames; i++) {
    sum += env[i]; if (i >= 2 * w + 1) sum -= env[i - 2 * w - 1];
    const c = i - w;
    if (c >= 0) { const n = Math.min(i + 1, 2 * w + 1); out[c] = Math.max(0, env[c] - sum / n); }
  }
  return { env: out, rate: RATE / HOP };
}

function autocorr(env: Float32Array, maxLag: number): Float64Array {
  const ac = new Float64Array(maxLag + 2);
  for (let l = 0; l <= maxLag + 1; l++) { let s = 0; for (let i = 0; i + l < env.length; i++) s += env[i] * env[i + l]; ac[l] = s / (env.length - l || 1); }
  return ac;
}

const at = (ac: Float64Array, l: number) => { const i = Math.floor(l); const f = l - i; return i + 1 < ac.length ? ac[i] * (1 - f) + ac[i + 1] * f : 0; };

export function estimateBpm(x: Float32Array, sampleRate: number, opts: { min?: number; max?: number } = {}): BpmResult | null {
  const { env, rate } = onsetEnvelope(x, sampleRate);
  if (env.length < rate * 4) return null;
  const min = opts.min ?? 50; const max = opts.max ?? 220;
  const maxLag = Math.ceil((60 * rate * 8) / min) + 2;
  const ac = autocorr(env, Math.min(maxLag, env.length - 2));
  let best = 0; let bestScore = -Infinity; let mean = 0; let count = 0;
  const scores: [number, number][] = [];
  for (let bpm = min; bpm <= max; bpm += 0.05) {
    const lag = (60 * rate) / bpm;
    let s = 0;
    for (let k = 1; k <= 8; k++) s += at(ac, lag * k) / k ** 0.5;
    // A strong pulse halfway between candidate beats means the candidate is half the real tempo.
    s -= 1.5 * (at(ac, lag / 2) + at(ac, lag * 1.5) / 1.5 ** 0.5);
    const prior = Math.exp(-0.5 * (Math.log2(bpm / 120) / 1.2) ** 2);
    const score = s * prior;
    scores.push([bpm, score]);
    mean += score; count++;
    if (score > bestScore) { bestScore = score; best = bpm; }
  }
  mean /= count;
  if (!(bestScore > 0)) return null;
  const alternatives = [best / 2, best * 2].filter((b) => b >= 30 && b <= 300).map((b) => Math.round(b * 10) / 10);
  return { bpm: Math.round(best * 10) / 10, confidence: Math.max(0, Math.min(1, (bestScore - mean) / bestScore)), alternatives, envelopeRate: rate };
}
