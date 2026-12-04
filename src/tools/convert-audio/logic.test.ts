import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { encodeWav, readWavInfo, decodeWavPcm, quantize } from './wav';
import { encodeFlac, readFlacInfo, crc8, crc16 } from './flac';
import {
  slice, cut, applyFades, fadeGain, peak, integratedLoudness, reverse, toChannels, resample, concat, timeStretch,
  changeSpeed, sine, zeroCrossingFreq, durationOf, gainToDb, dbToGain, clippedSamples, frames,
} from './dsp';
import { pickOutputRate, planOutput, parseTime, formatTime } from './logic';

const hasFfmpeg = (() => { try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } })();

describe('WAV encoder', () => {
  it('writes a correct 16-bit header', () => {
    const wav = encodeWav([new Float32Array([0, 0.5, -0.5, 1]), new Float32Array([1, -1, 0, 0])], 44100, 16);
    expect(wav.length).toBe(44 + 4 * 2 * 2);
    const info = readWavInfo(wav)!;
    expect(info).toMatchObject({ format: 1, channels: 2, sampleRate: 44100, byteRate: 176400, blockAlign: 4, bitsPerSample: 16, dataOffset: 44, dataBytes: 16, frames: 4 });
    const dv = new DataView(wav.buffer);
    expect(dv.getUint32(4, true)).toBe(36 + 16);
    expect(dv.getInt16(44, true)).toBe(0);
    expect(dv.getInt16(46, true)).toBe(32767);
    expect(dv.getInt16(48, true)).toBe(16384);
    expect(dv.getInt16(50, true)).toBe(-32767);
  });
  it('writes 24-bit and reads it back', () => {
    const wav = encodeWav([new Float32Array([0.25, -0.25, 0.999])], 48000, 24);
    const info = readWavInfo(wav)!;
    expect(info.bitsPerSample).toBe(24);
    expect(info.blockAlign).toBe(3);
    expect(info.byteRate).toBe(144000);
    const back = decodeWavPcm(wav)!;
    expect(back.channels[0][0]).toBeCloseTo(0.25, 6);
    expect(back.channels[0][1]).toBeCloseTo(-0.25, 6);
  });
  it('clips and rounds', () => {
    expect(quantize(2, 16)).toBe(32767);
    expect(quantize(-2, 16)).toBe(-32768);
    expect(quantize(0.5, 16)).toBe(16384);
  });
  it('rejects non-WAV bytes', () => {
    expect(readWavInfo(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]))).toBeNull();
  });
});

describe('FLAC encoder', () => {
  it('CRC tables match the FLAC polynomials', () => {
    const b = new TextEncoder().encode('123456789');
    expect(crc8(b, 0, b.length)).toBe(0xf4);
    expect(crc16(b, 0, b.length)).toBe(0xfee8);
  });
  it('writes STREAMINFO', () => {
    const p = sine(440, 1, 44100);
    const f = encodeFlac(p.channels, 44100, 16);
    expect(readFlacInfo(f)).toEqual({ sampleRate: 44100, channels: 1, bitsPerSample: 16, totalSamples: 44100 });
    // A pure tone compresses well below 16-bit PCM size.
    expect(f.length).toBeLessThan(44100 * 2 * 0.6);
  });
  it.skipIf(!hasFfmpeg)('is decoded bit-exactly by ffmpeg (mono, stereo, silence, odd length)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'fnrow-flac-'));
    const n = 10007;
    const L = new Float32Array(n); const R = new Float32Array(n);
    let seed = 1;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    for (let i = 0; i < n; i++) { L[i] = 0.6 * Math.sin(i / 7) + 0.05 * rnd(); R[i] = i < 3000 ? 0 : 0.3 * Math.sin(i / 11) + 0.4 * rnd(); }
    for (const [name, chans, bits] of [['mono', [L], 16], ['stereo', [L, R], 16], ['stereo24', [L, R], 24]] as const) {
      const flac = encodeFlac(chans as unknown as Float32Array[], 48000, bits);
      const path = join(dir, `${name}.flac`);
      writeFileSync(path, flac);
      const fmt = bits === 16 ? 's16le' : 's32le';
      const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', path, '-f', fmt, '-'], { maxBuffer: 1 << 26 });
      const got = bits === 16 ? new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2) : new Int32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
      expect(got.length).toBe(n * chans.length);
      for (let i = 0; i < n; i += 97) {
        for (let c = 0; c < chans.length; c++) {
          const want = quantize((chans as unknown as Float32Array[])[c][i], bits);
          const v = bits === 16 ? got[i * chans.length + c] : got[i * chans.length + c] >> 8;
          expect(v).toBe(want);
        }
      }
    }
  });
});

describe('DSP', () => {
  const rate = 8000;
  it('slices and cuts by time', () => {
    const p = sine(100, 2, rate);
    expect(frames(slice(p, 0.5, 1.5))).toBe(8000);
    expect(frames(slice(p, -1, 99))).toBe(16000);
    const c = cut(p, 0.5, 1.5);
    expect(durationOf(c)).toBeCloseTo(1 - 0.01, 3);
  });
  it('fade curves start at 0 and end at 1', () => {
    for (const curve of ['linear', 'equal-power', 'exponential', 's-curve'] as const) {
      expect(fadeGain(0, curve)).toBe(0);
      expect(fadeGain(1, curve)).toBe(1);
      expect(fadeGain(0.5, curve)).toBeGreaterThan(0);
    }
    expect(fadeGain(0.5, 'linear')).toBe(0.5);
    expect(fadeGain(0.5, 's-curve')).toBeCloseTo(0.5, 10);
    expect(fadeGain(0.5, 'equal-power')).toBeCloseTo(Math.SQRT1_2, 10);
    expect(gainToDb(fadeGain(0.5, 'exponential'))).toBeCloseTo(-30, 0);
  });
  it('applies fades to the ends only', () => {
    const p = { sampleRate: 100, channels: [new Float32Array(100).fill(1)] };
    applyFades(p, 0.1, 0.2, 'linear');
    expect(p.channels[0][0]).toBe(0);
    expect(p.channels[0][5]).toBeCloseTo(0.5, 6);
    expect(p.channels[0][50]).toBe(1);
    expect(p.channels[0][99]).toBe(0);
  });
  it('measures peak, gain and clipping', () => {
    const p = sine(100, 1, rate, 0.5);
    expect(peak(p)).toBeCloseTo(0.5, 3);
    expect(gainToDb(peak(p))).toBeCloseTo(-6.02, 1);
    expect(dbToGain(6.0206)).toBeCloseTo(2, 3);
    expect(clippedSamples(p, 1)).toBe(0);
    expect(clippedSamples(p, 4)).toBeGreaterThan(0);
  });
  it('integrated loudness of a full-scale 997 Hz sine is -3.01 LUFS (BS.1770 reference)', () => {
    for (const r of [44100, 48000]) {
      const p = sine(997, 5, r, 1);
      expect(integratedLoudness(p)).toBeCloseTo(-3.01, 1);
    }
    // 20 dB quieter is 20 LU lower; stereo adds two channels (+3.01 LU).
    expect(integratedLoudness(sine(997, 5, 48000, 0.1))).toBeCloseTo(-23.01, 1);
    const s = sine(997, 5, 48000, 0.1);
    expect(integratedLoudness({ sampleRate: 48000, channels: [s.channels[0], s.channels[0]] })).toBeCloseTo(-20.0, 1);
    expect(integratedLoudness({ sampleRate: 48000, channels: [new Float32Array(48000)] })).toBe(-Infinity);
  });
  it('reverses, mixes and resamples', () => {
    const p = { sampleRate: rate, channels: [new Float32Array([1, 2, 3])] };
    expect(Array.from(reverse(p).channels[0])).toEqual([3, 2, 1]);
    const st = toChannels({ sampleRate: rate, channels: [new Float32Array([1, 0]), new Float32Array([0, 1])] }, 1);
    expect(Array.from(st.channels[0])).toEqual([0.5, 0.5]);
    const up = resample(sine(440, 1, 44100), 48000);
    expect(frames(up)).toBe(48000);
    expect(zeroCrossingFreq(up.channels[0].subarray(1000, 47000), 48000)).toBeCloseTo(440, 0);
    const down = resample(sine(440, 1, 48000), 16000);
    expect(frames(down)).toBe(16000);
    expect(zeroCrossingFreq(down.channels[0].subarray(500, 15500), 16000)).toBeCloseTo(440, 0);
    expect(peak(slice(down, 0.1, 0.9))).toBeCloseTo(0.5, 1);
  });
  it('joins with gaps and crossfades', () => {
    const a = sine(100, 1, rate); const b = sine(200, 1, rate);
    expect(durationOf(concat([a, b]))).toBe(2);
    expect(durationOf(concat([a, b], { gap: 0.5 }))).toBe(2.5);
    expect(durationOf(concat([a, b], { crossfade: 0.25 }))).toBe(1.75);
    // Mixed rates and channels: everything goes to the highest.
    const c = concat([sine(100, 1, 8000), { sampleRate: 16000, channels: [new Float32Array(16000), new Float32Array(16000)] }]);
    expect(c.sampleRate).toBe(16000);
    expect(c.channels.length).toBe(2);
    expect(durationOf(c)).toBe(2);
  });
  it('time stretch keeps pitch, varispeed moves it', () => {
    const p = sine(440, 2, 16000);
    const slow = timeStretch(p, 0.5);
    expect(durationOf(slow)).toBeCloseTo(4, 2);
    expect(zeroCrossingFreq(slow.channels[0].subarray(4000, 60000), 16000)).toBeCloseTo(440, -1);
    const fast = changeSpeed(p, 1.5, true);
    expect(durationOf(fast)).toBeCloseTo(2 / 1.5, 2);
    expect(Math.abs(zeroCrossingFreq(fast.channels[0].subarray(2000, 18000), 16000) - 440)).toBeLessThan(5);
    const tape = changeSpeed(p, 2, false);
    expect(durationOf(tape)).toBeCloseTo(1, 2);
    expect(zeroCrossingFreq(tape.channels[0].subarray(1000, 15000), 16000)).toBeCloseTo(880, -1);
    const up = changeSpeed(p, 1, true, 12);
    expect(durationOf(up)).toBeCloseTo(2, 1);
    expect(Math.abs(zeroCrossingFreq(up.channels[0].subarray(2000, 28000), 16000) - 880)).toBeLessThan(10);
  });
});

describe('output planning', () => {
  it('picks encoder-friendly sample rates', () => {
    expect(pickOutputRate('mp3', 96000)).toBe(48000);
    expect(pickOutputRate('mp3', 44100)).toBe(44100);
    expect(pickOutputRate('mp3', 37000)).toBe(44100);
    expect(pickOutputRate('ogg', 44100)).toBe(48000);
    expect(pickOutputRate('wav', 96000)).toBe(96000);
    expect(pickOutputRate('flac', 192000)).toBe(192000);
  });
  it('maps "same as original" to a format', () => {
    const ok = { mp3: true, wav: true, flac: true, m4a: true, ogg: true };
    expect(planOutput('song.mp3', 'same', ok)).toBe('mp3');
    expect(planOutput('song.aac', 'same', ok)).toBe('m4a');
    expect(planOutput('song.m4a', 'same', { ...ok, m4a: false })).toBe('mp3');
    expect(planOutput('voice.webm', 'same', ok)).toBe('ogg');
    expect(planOutput('voice.aiff', 'same', ok)).toBe('wav');
    expect(planOutput('song.ogg', 'flac', ok)).toBe('flac');
  });
  it('parses and formats times', () => {
    expect(parseTime('75.5')).toBe(75.5);
    expect(parseTime('1:15.5')).toBe(75.5);
    expect(parseTime('1:02:03')).toBe(3723);
    expect(parseTime('0:61')).toBeNull();
    expect(parseTime('abc')).toBeNull();
    expect(formatTime(75.5)).toBe('1:15.500');
    expect(formatTime(3723.25)).toBe('1:02:03.250');
  });
});

// Keep the fixture helpers honest: the ffmpeg WAV fixtures parse with the reader.
describe('fixtures', () => {
  it('reads the generated tone fixture header', () => {
    const p = join(process.cwd(), 'tests/fixtures/audio/tone-440.wav');
    let bytes: Uint8Array;
    try { bytes = new Uint8Array(readFileSync(p)); } catch { return; }
    const info = readWavInfo(bytes)!;
    expect(info.sampleRate).toBe(44100);
    expect(info.channels).toBe(1);
    expect(info.duration).toBeCloseTo(2, 3);
    const pcm = decodeWavPcm(bytes)!;
    expect(zeroCrossingFreq(pcm.channels[0], 44100)).toBeCloseTo(440, 0);
  });
});
