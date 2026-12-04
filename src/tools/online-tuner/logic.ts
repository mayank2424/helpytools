/** Pitch detection (YIN) and note maths for the online tuner. */

export interface Pitch { freq: number; clarity: number }

/**
 * YIN pitch detector (de Cheveigné and Kawahara, 2002): cumulative mean normalised difference function,
 * absolute threshold, then parabolic interpolation. Returns null for silence or no clear pitch.
 */
export function yin(x: Float32Array, sampleRate: number, opts: { threshold?: number; minFreq?: number; maxFreq?: number; minRms?: number } = {}): Pitch | null {
  const threshold = opts.threshold ?? 0.12;
  const tauMax = Math.min(Math.floor(sampleRate / (opts.minFreq ?? 30)), Math.floor(x.length / 2));
  const tauMin = Math.max(2, Math.floor(sampleRate / (opts.maxFreq ?? 4200)));
  const W = x.length - tauMax;
  if (W < 32 || tauMax <= tauMin) return null;
  let rms = 0;
  for (let i = 0; i < x.length; i++) rms += x[i] * x[i];
  rms = Math.sqrt(rms / x.length);
  if (rms < (opts.minRms ?? 0.005)) return null;
  const d = new Float32Array(tauMax + 1);
  for (let tau = 1; tau <= tauMax; tau++) {
    let s = 0;
    for (let j = 0; j < W; j++) { const v = x[j] - x[j + tau]; s += v * v; }
    d[tau] = s;
  }
  // Cumulative mean normalised difference.
  const c = new Float32Array(tauMax + 1);
  c[0] = 1;
  let run = 0;
  for (let tau = 1; tau <= tauMax; tau++) { run += d[tau]; c[tau] = run > 0 ? (d[tau] * tau) / run : 1; }
  let tau = -1;
  for (let t = tauMin; t <= tauMax; t++) {
    if (c[t] < threshold) { while (t + 1 <= tauMax && c[t + 1] < c[t]) t++; tau = t; break; }
  }
  if (tau < 0) return null;
  // Parabolic interpolation around the minimum.
  let better = tau;
  if (tau > 1 && tau < tauMax) {
    const a = c[tau - 1]; const b = c[tau]; const e = c[tau + 1];
    const den = a + e - 2 * b;
    if (den !== 0) better = tau + (a - e) / (2 * den);
  }
  return { freq: sampleRate / better, clarity: 1 - c[tau] };
}

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export interface Note { name: string; octave: number; midi: number; cents: number; target: number }

/** Nearest equal-tempered note to a frequency, with the offset in cents (A4 = `a4` Hz). */
export function noteOf(freq: number, a4 = 440): Note {
  const m = 69 + 12 * Math.log2(freq / a4);
  const midi = Math.round(m);
  return { name: NOTE_NAMES[((midi % 12) + 12) % 12], octave: Math.floor(midi / 12) - 1, midi, cents: (m - midi) * 100, target: midiToFreq(midi, a4) };
}

export const midiToFreq = (midi: number, a4 = 440) => a4 * 2 ** ((midi - 69) / 12);

/** "E2" to MIDI 40. */
export function parseNote(s: string): number {
  const m = /^([A-G]#?)(-?\d)$/.exec(s);
  if (!m) throw new Error(`Bad note ${s}`);
  return NOTE_NAMES.indexOf(m[1]) + (Number(m[2]) + 1) * 12;
}

export const PRESETS: { id: string; name: string; strings: string[] }[] = [
  { id: 'chromatic', name: 'Chromatic (any note)', strings: [] },
  { id: 'guitar', name: 'Guitar, standard (E A D G B E)', strings: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
  { id: 'guitar-drop-d', name: 'Guitar, drop D (D A D G B E)', strings: ['D2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
  { id: 'bass', name: 'Bass, 4 string (E A D G)', strings: ['E1', 'A1', 'D2', 'G2'] },
  { id: 'ukulele', name: 'Ukulele (G C E A)', strings: ['G4', 'C4', 'E4', 'A4'] },
  { id: 'violin', name: 'Violin (G D A E)', strings: ['G3', 'D4', 'A4', 'E5'] },
  { id: 'viola', name: 'Viola (C G D A)', strings: ['C3', 'G3', 'D4', 'A4'] },
  { id: 'cello', name: 'Cello (C G D A)', strings: ['C2', 'G2', 'D3', 'A3'] },
];

/** For a preset, the closest string to a frequency and the offset in cents from it. */
export function nearestString(freq: number, strings: string[], a4 = 440): { index: number; note: string; cents: number; target: number } | null {
  if (!strings.length) return null;
  let best = { index: 0, note: strings[0], cents: Infinity, target: 0 };
  strings.forEach((s, i) => {
    const target = midiToFreq(parseNote(s), a4);
    const cents = 1200 * Math.log2(freq / target);
    if (Math.abs(cents) < Math.abs(best.cents)) best = { index: i, note: s, cents, target };
  });
  return best;
}

/** Median of the last few readings, to steady the display. */
export function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
