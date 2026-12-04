/** Waveform peaks: min and max per bucket of frames, across all channels. Pure, shared by worker and page. */

export interface Peaks {
  /** Interleaved [min0, max0, min1, max1, ...]. */
  data: Float32Array;
  framesPerPeak: number;
  sampleRate: number;
  channels: number;
  duration: number;
}

/** Bucket size so a file yields at most about 400k peaks (fine enough to zoom into a one-hour file). */
export function framesPerPeakFor(totalFrames: number): number {
  return Math.max(32, Math.ceil(totalFrames / 400_000));
}

/** Streaming peak builder: feed planar chunks in order, then call done(). */
export class PeakBuilder {
  private out: Float32Array;
  private n = 0;
  private inBucket = 0;
  private mn = Infinity;
  private mx = -Infinity;
  constructor(public framesPerPeak: number, expectedFrames: number) {
    this.out = new Float32Array(2 * (Math.ceil(expectedFrames / framesPerPeak) + 16));
  }
  add(chans: Float32Array[], count = chans[0]?.length || 0) {
    for (let i = 0; i < count; i++) {
      for (let c = 0; c < chans.length; c++) { const v = chans[c][i]; if (v < this.mn) this.mn = v; if (v > this.mx) this.mx = v; }
      if (++this.inBucket === this.framesPerPeak) this.flush();
    }
  }
  private flush() {
    if (this.n * 2 + 2 > this.out.length) { const next = new Float32Array(this.out.length * 2); next.set(this.out); this.out = next; }
    this.out[this.n * 2] = this.mn === Infinity ? 0 : this.mn;
    this.out[this.n * 2 + 1] = this.mx === -Infinity ? 0 : this.mx;
    this.n++; this.inBucket = 0; this.mn = Infinity; this.mx = -Infinity;
  }
  done(): Float32Array {
    if (this.inBucket) this.flush();
    return this.out.slice(0, this.n * 2);
  }
}

export function computePeaks(chans: Float32Array[], sampleRate: number): Peaks {
  const total = chans[0]?.length || 0;
  const fpp = framesPerPeakFor(total);
  const b = new PeakBuilder(fpp, total);
  b.add(chans);
  return { data: b.done(), framesPerPeak: fpp, sampleRate, channels: chans.length, duration: total / sampleRate };
}

/**
 * Reduce peaks to `columns` min/max pairs for the time window [t0, t1] (seconds).
 * Columns that fall between peaks reuse the nearest peak, so deep zoom still draws.
 */
export function peaksForView(p: Peaks, t0: number, t1: number, columns: number): Float32Array {
  const out = new Float32Array(columns * 2);
  const count = p.data.length / 2;
  const perSec = p.sampleRate / p.framesPerPeak;
  for (let x = 0; x < columns; x++) {
    const a = t0 + ((t1 - t0) * x) / columns;
    const b = t0 + ((t1 - t0) * (x + 1)) / columns;
    let i0 = Math.floor(a * perSec);
    let i1 = Math.max(i0 + 1, Math.ceil(b * perSec));
    i0 = Math.max(0, i0); i1 = Math.min(count, i1);
    let mn = 0; let mx = 0;
    if (i0 < i1) {
      mn = Infinity; mx = -Infinity;
      for (let i = i0; i < i1; i++) { const lo = p.data[i * 2]; const hi = p.data[i * 2 + 1]; if (lo < mn) mn = lo; if (hi > mx) mx = hi; }
    }
    out[x * 2] = mn; out[x * 2 + 1] = mx;
  }
  return out;
}
