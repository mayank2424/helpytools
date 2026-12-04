/** GIF timing and animated WebP assembly. Pure, unit tested. */

/**
 * GIF delays are whole hundredths of a second. Spread the rounding so the average matches the frame rate:
 * 15 fps gives 7, 7, 6, 7, 7, 6 ... (6.67 on average).
 */
export function gifDelays(fps: number, count: number): number[] {
  const exact = 100 / fps;
  const out: number[] = [];
  let acc = 0;
  for (let i = 0; i < count; i++) {
    const target = Math.round((i + 1) * exact);
    out.push(Math.max(2, target - acc));
    acc = target;
  }
  return out;
}

/** Loop setting for the GIF writer: 0 = forever, -1 = play once, n = repeat n more times. */
export function gifRepeat(loop: 'forever' | 'once' | number): number {
  if (loop === 'forever') return 0;
  if (loop === 'once') return -1;
  return Math.max(1, Math.round(loop));
}

/** Projected size from a sample of encoded frames. */
export function projectSize(sampleBytes: number, sampleFrames: number, totalFrames: number, headerBytes = 800): number {
  if (!sampleFrames) return 0;
  return Math.round(headerBytes + (sampleBytes / sampleFrames) * totalFrames);
}

/* --------------------------------------------------------- animated WebP */

interface Chunk { id: string; data: Uint8Array }

function readChunks(webp: Uint8Array): Chunk[] {
  const tag = (o: number) => String.fromCharCode(webp[o], webp[o + 1], webp[o + 2], webp[o + 3]);
  if (tag(0) !== 'RIFF' || tag(8) !== 'WEBP') throw new Error('not a WebP image');
  const out: Chunk[] = [];
  let p = 12;
  while (p + 8 <= webp.length) {
    const id = tag(p);
    const size = webp[p + 4] | (webp[p + 5] << 8) | (webp[p + 6] << 16) | (webp[p + 7] << 24);
    out.push({ id, data: webp.subarray(p + 8, p + 8 + size) });
    p += 8 + size + (size % 2);
  }
  return out;
}

const u24 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255];
const u32 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));

function chunk(id: string, payload: Uint8Array | number[]): Uint8Array {
  const data = payload instanceof Uint8Array ? payload : Uint8Array.from(payload);
  const pad = data.length % 2;
  const out = new Uint8Array(8 + data.length + pad);
  out.set(ascii(id), 0);
  out.set(u32(data.length), 4);
  out.set(data, 8);
  return out;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const n = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/**
 * Build an animated WebP from still WebP images of the same size (as the browser's canvas encoder makes them).
 * `loop` 0 = forever.
 */
export function buildAnimatedWebp(stills: { webp: Uint8Array; durationMs: number }[], width: number, height: number, loop = 0): Uint8Array {
  let alpha = false;
  const frames = stills.map(({ webp, durationMs }) => {
    const chunks = readChunks(webp).filter((c) => c.id === 'ALPH' || c.id === 'VP8 ' || c.id === 'VP8L');
    if (!chunks.some((c) => c.id === 'VP8 ' || c.id === 'VP8L')) throw new Error('WebP frame has no image data');
    if (chunks.some((c) => c.id === 'ALPH')) alpha = true;
    const body = concat(chunks.map((c) => chunk(c.id, c.data)));
    const head = [...u24(0), ...u24(0), ...u24(width - 1), ...u24(height - 1), ...u24(Math.max(1, Math.round(durationMs))), 0b10];
    return chunk('ANMF', concat([Uint8Array.from(head), body]));
  });
  const vp8x = chunk('VP8X', [(alpha ? 0x10 : 0) | 0x02, 0, 0, 0, ...u24(width - 1), ...u24(height - 1)]);
  const anim = chunk('ANIM', [0, 0, 0, 0, loop & 255, (loop >> 8) & 255]);
  const body = concat([Uint8Array.from(ascii('WEBP')), vp8x, anim, ...frames]);
  return concat([Uint8Array.from(ascii('RIFF')), Uint8Array.from(u32(body.length)), body]);
}

/** Read back the basics of an animated WebP (for tests and the statement). */
export function inspectAnimatedWebp(bytes: Uint8Array): { width: number; height: number; frames: number; loop: number; durationMs: number } {
  const chunks = readChunks(bytes);
  const x = chunks.find((c) => c.id === 'VP8X');
  const a = chunks.find((c) => c.id === 'ANIM');
  if (!x || !a) throw new Error('not an animated WebP');
  const r24 = (d: Uint8Array, o: number) => d[o] | (d[o + 1] << 8) | (d[o + 2] << 16);
  const frames = chunks.filter((c) => c.id === 'ANMF');
  return {
    width: r24(x.data, 4) + 1,
    height: r24(x.data, 7) + 1,
    frames: frames.length,
    loop: a.data[4] | (a.data[5] << 8),
    durationMs: frames.reduce((n, f) => n + r24(f.data, 12), 0),
  };
}
