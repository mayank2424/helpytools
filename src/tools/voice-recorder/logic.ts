/** Recorder helpers: container choice and level metering maths. */

/** The first recording type this browser supports, in order of preference. */
export function pickMimeType(isSupported: (t: string) => boolean): { mime: string; ext: string; label: string } {
  const options = [
    { mime: 'audio/webm;codecs=opus', ext: 'webm', label: 'WebM (Opus)' },
    { mime: 'audio/ogg;codecs=opus', ext: 'ogg', label: 'OGG (Opus)' },
    { mime: 'audio/mp4;codecs=mp4a.40.2', ext: 'm4a', label: 'M4A (AAC)' },
    { mime: 'audio/mp4', ext: 'm4a', label: 'M4A' },
  ];
  for (const o of options) if (isSupported(o.mime)) return o;
  return { mime: '', ext: 'webm', label: 'browser default' };
}

/** Peak level in dBFS of a block of samples, floored at -90. */
export function peakDb(x: Float32Array): number {
  let p = 0;
  for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > p) p = v; }
  return p > 0 ? Math.max(-90, 20 * Math.log10(p)) : -90;
}

/** Meter position 0..1 for a dBFS level over a 60 dB range. */
export const meterFill = (db: number) => Math.max(0, Math.min(1, (db + 60) / 60));

/** Elapsed time as m:ss.t */
export function elapsed(ms: number): string {
  const t = Math.max(0, Math.floor(ms / 100));
  const m = Math.floor(t / 600); const s = Math.floor((t % 600) / 10); const d = t % 10;
  return `${m}:${String(s).padStart(2, '0')}.${d}`;
}
