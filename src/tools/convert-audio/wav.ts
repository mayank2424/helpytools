/** WAV (RIFF PCM) writer and header reader. Pure, no DOM, shared by the audio tools. */

/** Float sample (-1..1) to a signed integer of `bits` bits, rounded and clipped. */
export function quantize(x: number, bits: 16 | 24): number {
  const max = bits === 16 ? 32767 : 8388607;
  const v = Math.round(x * max);
  return v > max ? max : v < -max - 1 ? -max - 1 : v;
}

/** Planar float channels to a 16 or 24 bit PCM WAV file. */
export function encodeWav(channels: Float32Array[], sampleRate: number, bits: 16 | 24 = 16): Uint8Array {
  const nch = channels.length;
  const frames = nch ? channels[0].length : 0;
  const bps = bits / 8;
  const dataBytes = frames * nch * bps;
  const out = new Uint8Array(44 + dataBytes + (dataBytes & 1));
  const dv = new DataView(out.buffer);
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) out[o + i] = s.charCodeAt(i); };
  str(0, 'RIFF'); dv.setUint32(4, 36 + dataBytes + (dataBytes & 1), true); str(8, 'WAVE');
  str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, nch, true);
  dv.setUint32(24, sampleRate, true); dv.setUint32(28, sampleRate * nch * bps, true); dv.setUint16(32, nch * bps, true); dv.setUint16(34, bits, true);
  str(36, 'data'); dv.setUint32(40, dataBytes, true);
  let o = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < nch; c++) {
      const v = quantize(channels[c][i], bits);
      if (bits === 16) { dv.setInt16(o, v, true); o += 2; }
      else { out[o] = v & 255; out[o + 1] = (v >> 8) & 255; out[o + 2] = (v >> 16) & 255; o += 3; }
    }
  }
  return out;
}

export interface WavInfo {
  format: number; channels: number; sampleRate: number; byteRate: number; blockAlign: number;
  bitsPerSample: number; dataOffset: number; dataBytes: number; frames: number; duration: number;
}

/** Read the fmt and data chunks of a RIFF WAVE file. Returns null when the bytes are not a WAV. */
export function readWavInfo(bytes: Uint8Array): WavInfo | null {
  if (bytes.length < 12) return null;
  const tag = (o: number) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let o = 12;
  let fmt: Omit<WavInfo, 'dataOffset' | 'dataBytes' | 'frames' | 'duration'> | null = null;
  while (o + 8 <= bytes.length) {
    const id = tag(o);
    const size = dv.getUint32(o + 4, true);
    if (id === 'fmt ') {
      fmt = { format: dv.getUint16(o + 8, true), channels: dv.getUint16(o + 10, true), sampleRate: dv.getUint32(o + 12, true),
        byteRate: dv.getUint32(o + 16, true), blockAlign: dv.getUint16(o + 20, true), bitsPerSample: dv.getUint16(o + 22, true) };
    } else if (id === 'data' && fmt) {
      const dataBytes = Math.min(size, bytes.length - o - 8);
      const frames = fmt.blockAlign ? Math.floor(dataBytes / fmt.blockAlign) : 0;
      return { ...fmt, dataOffset: o + 8, dataBytes, frames, duration: fmt.sampleRate ? frames / fmt.sampleRate : 0 };
    }
    o += 8 + size + (size & 1);
  }
  return null;
}

/** Decode 16 or 24 bit PCM WAV bytes to planar floats (used by tests and small helpers). */
export function decodeWavPcm(bytes: Uint8Array): { sampleRate: number; channels: Float32Array[] } | null {
  const info = readWavInfo(bytes);
  if (!info || info.format !== 1 || (info.bitsPerSample !== 16 && info.bitsPerSample !== 24)) return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chans = Array.from({ length: info.channels }, () => new Float32Array(info.frames));
  const bps = info.bitsPerSample / 8;
  let o = info.dataOffset;
  for (let i = 0; i < info.frames; i++) {
    for (let c = 0; c < info.channels; c++) {
      if (bps === 2) chans[c][i] = dv.getInt16(o, true) / 32767;
      else { const v = (bytes[o] | (bytes[o + 1] << 8) | (bytes[o + 2] << 16)) << 8 >> 8; chans[c][i] = v / 8388607; }
      o += bps;
    }
  }
  return { sampleRate: info.sampleRate, channels: chans };
}
