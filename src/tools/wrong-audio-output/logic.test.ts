import { describe, it, expect } from 'vitest';
import { chimeWav, outputs } from './logic';

describe('test sound', () => {
  it('writes a valid stereo 16-bit WAV of 0.9 s', () => {
    const w = chimeWav('both', 8000);
    const dv = new DataView(w.buffer);
    expect(String.fromCharCode(...w.slice(0, 4))).toBe('RIFF');
    expect(String.fromCharCode(...w.slice(8, 12))).toBe('WAVE');
    expect(dv.getUint16(22, true)).toBe(2);
    expect(dv.getUint32(24, true)).toBe(8000);
    expect(dv.getUint32(40, true)).toBe(7200 * 4);
    expect(w.length).toBe(44 + 7200 * 4);
  });
  it('puts sound only on the chosen side', () => {
    const pcm = (side: 'left' | 'right') => new Int16Array(chimeWav(side, 8000).buffer.slice(44));
    const energy = (a: Int16Array, ch: number) => { let n = 0; for (let i = ch; i < a.length; i += 2) n += Math.abs(a[i]); return n; };
    const l = pcm('left');
    expect(energy(l, 0)).toBeGreaterThan(0);
    expect(energy(l, 1)).toBe(0);
    const r = pcm('right');
    expect(energy(r, 0)).toBe(0);
    expect(energy(r, 1)).toBeGreaterThan(0);
  });
});

describe('outputs', () => {
  it('drops the default alias, de-duplicates and marks the default', () => {
    expect(outputs([
      { kind: 'audioinput', deviceId: 'm', label: 'Mic' },
      { kind: 'audiooutput', deviceId: 'default', label: 'Default - AirPods Pro (Bluetooth)' },
      { kind: 'audiooutput', deviceId: 'a', label: 'MacBook Pro Speakers (Built-in)' },
      { kind: 'audiooutput', deviceId: 'b', label: 'AirPods Pro (Bluetooth)' },
      { kind: 'audiooutput', deviceId: 'b', label: 'AirPods Pro (Bluetooth)' },
      { kind: 'audiooutput', deviceId: 'c', label: '' },
    ])).toEqual([
      { id: 'a', name: 'MacBook Pro Speakers (Built-in)', isDefault: false },
      { id: 'b', name: 'AirPods Pro (Bluetooth)', isDefault: true },
      { id: 'c', name: 'Output 3', isDefault: false },
    ]);
  });
});
