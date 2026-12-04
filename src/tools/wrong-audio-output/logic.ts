/** Test sound and output-device helpers. Pure, unit tested. */

export type Side = 'left' | 'right' | 'both';

/**
 * A short two-note chime as a 16-bit stereo WAV, on the left, right or both channels.
 * Made here so the test needs no audio file and no network.
 */
export function chimeWav(side: Side, sampleRate = 44100): Uint8Array {
  const notes = [{ f: 659.25, at: 0 }, { f: 880, at: 0.18 }];
  const seconds = 0.9;
  const frames = Math.round(seconds * sampleRate);
  const data = new Int16Array(frames * 2);
  for (let i = 0; i < frames; i++) {
    const t = i / sampleRate;
    let v = 0;
    for (const n of notes) {
      const u = t - n.at;
      if (u < 0) continue;
      const env = Math.min(1, u / 0.008) * Math.exp(-u * 5);
      v += Math.sin(2 * Math.PI * n.f * u) * env * 0.35;
    }
    const s = Math.max(-1, Math.min(1, v)) * 32767;
    data[i * 2] = side === 'right' ? 0 : s;
    data[i * 2 + 1] = side === 'left' ? 0 : s;
  }
  const bytes = new Uint8Array(44 + data.byteLength);
  const dv = new DataView(bytes.buffer);
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) bytes[o + i] = s.charCodeAt(i); };
  str(0, 'RIFF'); dv.setUint32(4, 36 + data.byteLength, true); str(8, 'WAVE');
  str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
  dv.setUint32(24, sampleRate, true); dv.setUint32(28, sampleRate * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true);
  str(36, 'data'); dv.setUint32(40, data.byteLength, true);
  bytes.set(new Uint8Array(data.buffer), 44);
  return bytes;
}

export interface Out { id: string; name: string; isDefault: boolean }

/**
 * Turn enumerateDevices() output into a clean list: one entry per real device, the system default marked.
 * Chrome adds a "default" entry named "Default - <device>"; Safari and Firefox may list unnamed devices before permission.
 */
export function outputs(devs: { kind: string; deviceId: string; label: string }[]): Out[] {
  const outs = devs.filter((d) => d.kind === 'audiooutput');
  const def = outs.find((d) => d.deviceId === 'default');
  const defName = def ? def.label.replace(/^Default - /, '').trim() : '';
  const list = outs.filter((d) => d.deviceId !== 'default' && d.deviceId !== 'communications' && d.deviceId);
  const seen = new Set<string>();
  return list.filter((d) => !seen.has(d.deviceId) && seen.add(d.deviceId)).map((d, i) => ({
    id: d.deviceId, name: d.label || `Output ${i + 1}`, isDefault: !!defName && d.label === defName,
  }));
}
