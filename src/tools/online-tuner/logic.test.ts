import { describe, it, expect } from 'vitest';
import { yin, noteOf, nearestString, parseNote, midiToFreq, PRESETS, median } from './logic';

const tone = (f: number, sr: number, n: number, kind: 'sine' | 'saw' = 'sine', amp = 0.5) => {
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) { const ph = (f * i) / sr; x[i] = amp * (kind === 'sine' ? Math.sin(2 * Math.PI * ph) : 2 * (ph - Math.floor(ph + 0.5))); }
  return x;
};

describe('YIN pitch detection', () => {
  it('finds sine pitches within 0.1%', () => {
    for (const f of [41.2, 82.41, 110, 196, 440, 659.25, 1318.5]) {
      const p = yin(tone(f, 48000, 4096), 48000)!;
      expect(Math.abs(p.freq - f) / f).toBeLessThan(0.001);
    }
  });
  it('does not jump an octave on harmonic-rich sawtooth waves', () => {
    for (const f of [82.41, 146.83, 220]) {
      const p = yin(tone(f, 44100, 4096, 'saw'), 44100)!;
      expect(Math.abs(p.freq - f) / f).toBeLessThan(0.002);
    }
  });
  it('returns null for silence and white noise', () => {
    expect(yin(new Float32Array(4096), 48000)).toBeNull();
    let seed = 7;
    const noise = new Float32Array(4096).map(() => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5);
    expect(yin(noise, 48000)).toBeNull();
  });
});

describe('notes', () => {
  it('names notes and cents', () => {
    expect(noteOf(440)).toMatchObject({ name: 'A', octave: 4, midi: 69 });
    expect(noteOf(440).cents).toBeCloseTo(0, 6);
    expect(noteOf(261.63)).toMatchObject({ name: 'C', octave: 4 });
    const sharp = noteOf(440 * 2 ** (24 / 1200));
    expect(sharp.cents).toBeCloseTo(24, 6);
    expect(noteOf(82.41)).toMatchObject({ name: 'E', octave: 2 });
    expect(noteOf(432, 432)).toMatchObject({ name: 'A', octave: 4 });
    expect(noteOf(466.16)).toMatchObject({ name: 'A#', octave: 4 });
  });
  it('parses notes and finds the nearest string', () => {
    expect(parseNote('E2')).toBe(40);
    expect(parseNote('A4')).toBe(69);
    expect(midiToFreq(40)).toBeCloseTo(82.407, 3);
    const guitar = PRESETS.find((p) => p.id === 'guitar')!.strings;
    const s = nearestString(110 * 2 ** (-10 / 1200), guitar)!;
    expect(s.note).toBe('A2');
    expect(s.cents).toBeCloseTo(-10, 6);
    expect(nearestString(330, guitar)!.note).toBe('E4');
  });
  it('median steadies readings', () => {
    expect(median([1, 100, 2])).toBe(2);
    expect(median([1, 2, 3, 4])).toBe(2.5);
  });
});
