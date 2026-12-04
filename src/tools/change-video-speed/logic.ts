/**
 * Streaming audio helpers for speed changes, merging and speech recognition. Pure, unit tested.
 * Audio is planar: one Float32Array per channel.
 */

export const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4] as const;

/** Clamp a speed to the supported range 0.25x to 4x. */
export const clampSpeed = (s: number) => Math.min(4, Math.max(0.25, Number.isFinite(s) ? s : 1));

/** Output duration for a speed. */
export const sped = (duration: number, speed: number) => duration / clampSpeed(speed);

/**
 * Linear-interpolation resampler that keeps state between chunks.
 * `step` is how many input samples to advance per output sample: 2 plays twice as fast (and an octave higher),
 * 44100 / 48000 converts 44.1 kHz to 48 kHz.
 */
export class LinearResampler {
  private prev: Float32Array;
  private pos = 0;
  constructor(readonly channels: number, readonly step: number) {
    this.prev = new Float32Array(channels);
  }

  push(input: Float32Array[]): Float32Array[] {
    const n = input[0]?.length || 0;
    if (!n) return input.map(() => new Float32Array(0));
    const count = Math.max(0, Math.floor((n - 1 - this.pos) / this.step) + 1);
    const out = Array.from({ length: this.channels }, () => new Float32Array(count));
    let pos = this.pos;
    for (let j = 0; j < count; j++, pos += this.step) {
      const i0 = Math.floor(pos);
      const frac = pos - i0;
      for (let c = 0; c < this.channels; c++) {
        const src = input[Math.min(c, input.length - 1)];
        const a = i0 < 0 ? this.prev[c] : src[i0];
        const b = i0 + 1 < n ? src[i0 + 1] : a;
        out[c][j] = a + (b - a) * frac;
      }
    }
    this.pos = pos - n;
    for (let c = 0; c < this.channels; c++) this.prev[c] = input[Math.min(c, input.length - 1)][n - 1];
    return out;
  }
}

/** Mix or spread channels: mono to stereo copies, stereo to mono averages, more channels average down. */
export function remix(input: Float32Array[], channels: number): Float32Array[] {
  if (input.length === channels) return input;
  if (channels === 1) {
    const n = input[0].length;
    const out = new Float32Array(n);
    for (const ch of input) for (let i = 0; i < n; i++) out[i] += ch[i] / input.length;
    return [out];
  }
  if (input.length === 1) return Array.from({ length: channels }, () => input[0]);
  // Down-mix to the first `channels` channels, folding the rest in evenly.
  const out = input.slice(0, channels).map((c) => Float32Array.from(c));
  for (let k = channels; k < input.length; k++) {
    for (let c = 0; c < channels; c++) for (let i = 0; i < out[c].length; i++) out[c][i] += input[k][i] / channels;
  }
  return out;
}

/**
 * WSOLA time stretcher: changes speed while keeping pitch. Works chunk by chunk.
 * speed 2 makes audio half as long at the same pitch.
 */
export class TimeStretcher {
  private readonly N: number;
  private readonly Hs: number;
  private readonly Ha: number;
  private readonly delta: number;
  private readonly win: Float32Array;
  private buf: Float32Array[];
  private bufStart = 0; // input index of buf[*][0]
  private bufLen = 0;
  private k = 0;
  private prevPos = -1;
  private acc: Float32Array[];
  private flushed = false;

  constructor(readonly channels: number, readonly sampleRate: number, readonly speed: number) {
    let N = Math.round(sampleRate * 0.04);
    N += N % 2;
    this.N = N;
    this.Hs = N / 2;
    this.Ha = this.Hs * speed;
    this.delta = Math.round(N / 4);
    this.win = new Float32Array(N);
    for (let i = 0; i < N; i++) this.win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
    this.buf = Array.from({ length: channels }, () => new Float32Array(N * 8));
    this.acc = Array.from({ length: channels }, () => new Float32Array(N));
  }

  private append(input: Float32Array[]) {
    const n = input[0].length;
    if (this.bufLen + n > this.buf[0].length) {
      const size = Math.max(this.buf[0].length * 2, this.bufLen + n);
      this.buf = this.buf.map((b) => { const nb = new Float32Array(size); nb.set(b.subarray(0, this.bufLen)); return nb; });
    }
    for (let c = 0; c < this.channels; c++) this.buf[c].set(input[Math.min(c, input.length - 1)], this.bufLen);
    this.bufLen += n;
  }

  private sample(c: number, idx: number): number {
    const i = idx - this.bufStart;
    return i >= 0 && i < this.bufLen ? this.buf[c][i] : 0;
  }

  /** Best frame start near `nominal` whose start continues the previous frame most smoothly. */
  private bestPos(nominal: number): number {
    if (this.prevPos < 0) return Math.max(0, Math.round(nominal));
    const target = this.prevPos + this.Hs;
    const lo = Math.max(this.bufStart, Math.round(nominal) - this.delta);
    const hi = Math.round(nominal) + this.delta;
    const L = Math.round(this.N / 2);
    let best = Math.max(lo, Math.round(nominal));
    let bestScore = -Infinity;
    for (let p = lo; p <= hi; p += 2) {
      let s = 0;
      for (let i = 0; i < L; i += 3) {
        let a = 0;
        let b = 0;
        for (let c = 0; c < this.channels; c++) { a += this.sample(c, target + i); b += this.sample(c, p + i); }
        s += a * b;
      }
      if (s > bestScore) { bestScore = s; best = p; }
    }
    return best;
  }

  /** Input index we need up to (exclusive) before the next frame can be placed. */
  private need(): number {
    const nominal = Math.round(this.k * this.Ha);
    return Math.max(nominal + this.delta + this.N, this.prevPos < 0 ? 0 : this.prevPos + this.Hs + this.N);
  }

  private step(out: Float32Array[][]) {
    const pos = this.bestPos(this.k * this.Ha);
    for (let c = 0; c < this.channels; c++) {
      const a = this.acc[c];
      for (let i = 0; i < this.N; i++) a[i] += this.win[i] * this.sample(c, pos + i);
    }
    out.push(this.acc.map((a) => a.slice(0, this.Hs)));
    for (let c = 0; c < this.channels; c++) {
      const a = this.acc[c];
      a.copyWithin(0, this.Hs);
      a.fill(0, this.N - this.Hs);
    }
    this.prevPos = pos;
    this.k++;
    // Drop input nobody needs any more.
    const keepFrom = Math.min(Math.round(this.k * this.Ha) - this.delta, this.prevPos + this.Hs) - 2;
    const drop = keepFrom - this.bufStart;
    if (drop > this.N * 4) {
      for (let c = 0; c < this.channels; c++) this.buf[c].copyWithin(0, drop, this.bufLen);
      this.bufLen -= drop;
      this.bufStart += drop;
    }
  }

  push(input: Float32Array[]): Float32Array[] {
    if (input[0]?.length) this.append(input);
    const parts: Float32Array[][] = [];
    while (this.need() <= this.bufStart + this.bufLen) this.step(parts);
    return concatPlanar(parts, this.channels);
  }

  /** Emit what is left once the input has ended. */
  flush(): Float32Array[] {
    if (this.flushed) return Array.from({ length: this.channels }, () => new Float32Array(0));
    this.flushed = true;
    const parts: Float32Array[][] = [];
    const end = this.bufStart + this.bufLen;
    while (Math.round(this.k * this.Ha) < end) this.step(parts);
    return concatPlanar(parts, this.channels);
  }
}

export function concatPlanar(parts: Float32Array[][], channels: number): Float32Array[] {
  const n = parts.reduce((s, p) => s + p[0].length, 0);
  const out = Array.from({ length: channels }, () => new Float32Array(n));
  let o = 0;
  for (const p of parts) {
    for (let c = 0; c < channels; c++) out[c].set(p[c], o);
    o += p[0].length;
  }
  return out;
}

/** Interleave planar audio (for formats that want it). */
export function interleave(planar: Float32Array[]): Float32Array {
  const ch = planar.length;
  const n = planar[0]?.length || 0;
  const out = new Float32Array(n * ch);
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) out[i * ch + c] = planar[c][i];
  return out;
}

/**
 * Keep frames so the output never exceeds `maxFps`: returns true if a frame at output time `t` should be kept,
 * given the output time of the last kept frame.
 */
export const keepFrame = (t: number, lastKept: number | null, maxFps: number) => lastKept === null || t - lastKept >= 1 / maxFps - 1e-6;
