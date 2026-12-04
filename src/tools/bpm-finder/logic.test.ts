import { describe, it, expect } from 'vitest';
import { estimateBpm } from './logic';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodeWavPcm } from '../convert-audio/wav';

function clickTrack(bpm: number, seconds: number, sr: number, noise = 0.02): Float32Array {
  const x = new Float32Array(seconds * sr);
  let seed = 11;
  for (let i = 0; i < x.length; i++) x[i] = noise * (((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5);
  const period = (60 / bpm) * sr;
  for (let b = 0; b * period < x.length; b++) {
    const s = Math.round(b * period);
    for (let i = 0; i < 0.02 * sr && s + i < x.length; i++) x[s + i] += 0.8 * Math.sin((2 * Math.PI * 1000 * i) / sr) * Math.exp(-i / (0.005 * sr));
  }
  return x;
}

describe('BPM estimation', () => {
  for (const bpm of [72, 95, 120, 128, 140, 174]) {
    it(`finds ${bpm} BPM in a synthetic click track`, () => {
      const r = estimateBpm(clickTrack(bpm, 20, 44100), 44100)!;
      expect(Math.abs(r.bpm - bpm)).toBeLessThanOrEqual(0.5);
    });
  }
  it('reads the 120 BPM fixture', () => {
    const pcm = decodeWavPcm(new Uint8Array(readFileSync(join(process.cwd(), 'tests/fixtures/audio/click-120bpm.wav'))))!;
    expect(Math.abs(estimateBpm(pcm.channels[0], pcm.sampleRate)!.bpm - 120)).toBeLessThanOrEqual(0.5);
  });
  it('returns null for very short or silent audio', () => {
    expect(estimateBpm(new Float32Array(44100), 44100)).toBeNull();
    expect(estimateBpm(new Float32Array(44100 * 10), 44100)).toBeNull();
  });
});
