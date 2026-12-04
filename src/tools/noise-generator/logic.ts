/** Noise colours and timer helpers for the noise generator. The generators live in noise-worklet.js. */
// @ts-ignore plain JS module shared with the AudioWorklet
import { makeGenerator as gen } from './noise-worklet.js';

export type NoiseColor = 'white' | 'pink' | 'brown';
export const makeGenerator = gen as (color: NoiseColor, random?: () => number) => () => number;

export function renderNoise(color: NoiseColor, frames: number, random?: () => number): Float32Array {
  const g = makeGenerator(color, random);
  const out = new Float32Array(frames);
  for (let i = 0; i < frames; i++) out[i] = g();
  return out;
}

/** "12:05" style countdown from milliseconds. */
export function countdown(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const r = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
}

/** Least-squares slope of y against x. */
export function slope(xs: number[], ys: number[]): number {
  const n = xs.length; const mx = xs.reduce((a, b) => a + b, 0) / n; const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0; let den = 0;
  for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  return num / den;
}
