/** Spectrum analyser maths: bin frequencies, peak picking with interpolation, log frequency axis. */

export const binFreq = (bin: number, sampleRate: number, fftSize: number) => (bin * sampleRate) / fftSize;

/**
 * The strongest bin between minHz and maxHz in a dB spectrum, refined by parabolic interpolation.
 * Returns null when nothing rises above `floorDb`.
 */
export function peakFrequency(db: Float32Array, sampleRate: number, fftSize: number, minHz = 20, maxHz = 20000, floorDb = -90): { freq: number; db: number } | null {
  const k0 = Math.max(1, Math.ceil((minHz * fftSize) / sampleRate));
  const k1 = Math.min(db.length - 2, Math.floor((maxHz * fftSize) / sampleRate));
  let best = -1; let bestV = -Infinity;
  for (let k = k0; k <= k1; k++) if (db[k] > bestV) { bestV = db[k]; best = k; }
  if (best < 0 || bestV < floorDb || !Number.isFinite(bestV)) return null;
  const a = db[best - 1]; const b = db[best]; const c = db[best + 1];
  const den = a - 2 * b + c;
  const off = den !== 0 && Number.isFinite(a) && Number.isFinite(c) ? (0.5 * (a - c)) / den : 0;
  return { freq: binFreq(best + Math.max(-0.5, Math.min(0.5, off)), sampleRate, fftSize), db: b - 0.25 * (a - c) * off };
}

/** Position 0..1 of a frequency on a log axis from lo to hi. */
export const logX = (f: number, lo = 20, hi = 20000) => Math.log(Math.max(lo, Math.min(hi, f)) / lo) / Math.log(hi / lo);
/** Frequency at position 0..1 on a log axis. */
export const logF = (x: number, lo = 20, hi = 20000) => lo * (hi / lo) ** x;

/** "440 Hz", "1.25 kHz". */
export const fmtHz = (f: number) => (f >= 1000 ? `${(f / 1000).toFixed(f >= 10000 ? 1 : 2)} kHz` : `${f.toFixed(f < 100 ? 1 : 0)} Hz`);
