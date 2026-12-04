/**
 * A small, dependency-free GIF decoder: parses the file, decodes LZW image data and composes frames with
 * disposal and transparency, yielding full RGBA frames one at a time. Pure, unit tested.
 */

export interface GifFrameDesc {
  left: number; top: number; width: number; height: number;
  interlaced: boolean;
  palette: Uint8Array | null; // local colour table, RGB triplets
  transparent: number | null;
  disposal: number;
  delayCs: number;
  minCodeSize: number;
  data: Uint8Array; // concatenated LZW sub-block data
}

export interface ParsedGif {
  width: number;
  height: number;
  globalPalette: Uint8Array | null;
  background: number;
  /** NETSCAPE loop count: 0 = forever, n = repeat n times, null = no loop block (plays once). */
  loopCount: number | null;
  frames: GifFrameDesc[];
}

export function parseGif(bytes: Uint8Array): ParsedGif {
  const sig = String.fromCharCode(...bytes.subarray(0, 6));
  if (sig !== 'GIF87a' && sig !== 'GIF89a') throw new Error('not a GIF');
  let p = 6;
  const u16 = () => { const v = bytes[p] | (bytes[p + 1] << 8); p += 2; return v; };
  const need = (n: number) => { if (p + n > bytes.length) throw new Error('truncated GIF'); };
  need(7);
  const width = u16();
  const height = u16();
  const packed = bytes[p++];
  const background = bytes[p++];
  p++; // aspect
  let globalPalette: Uint8Array | null = null;
  if (packed & 0x80) {
    const n = 3 * (1 << ((packed & 7) + 1));
    need(n);
    globalPalette = bytes.subarray(p, p + n);
    p += n;
  }
  const readSubBlocks = (): Uint8Array => {
    const parts: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      need(1);
      const len = bytes[p++];
      if (!len) break;
      need(len);
      parts.push(bytes.subarray(p, p + len));
      total += len;
      p += len;
    }
    const out = new Uint8Array(total);
    let o = 0;
    for (const part of parts) { out.set(part, o); o += part.length; }
    return out;
  };
  let loopCount: number | null = null;
  let gce = { transparent: null as number | null, disposal: 0, delayCs: 0 };
  const frames: GifFrameDesc[] = [];
  while (p < bytes.length) {
    const b = bytes[p++];
    if (b === 0x3b) break;
    if (b === 0x21) {
      need(1);
      const label = bytes[p++];
      if (label === 0xf9) {
        const data = readSubBlocks();
        if (data.length >= 4) {
          gce = { disposal: (data[0] >> 2) & 7, transparent: data[0] & 1 ? data[3] : null, delayCs: data[1] | (data[2] << 8) };
        }
      } else if (label === 0xff) {
        need(1);
        const len = bytes[p++];
        need(len);
        const app = String.fromCharCode(...bytes.subarray(p, p + len));
        p += len;
        const data = readSubBlocks();
        if ((app === 'NETSCAPE2.0' || app === 'ANIMEXTS1.0') && data.length >= 3 && data[0] === 1) loopCount = data[1] | (data[2] << 8);
      } else readSubBlocks();
    } else if (b === 0x2c) {
      need(9);
      const left = u16();
      const top = u16();
      const w = u16();
      const h = u16();
      const fp = bytes[p++];
      let palette: Uint8Array | null = null;
      if (fp & 0x80) {
        const n = 3 * (1 << ((fp & 7) + 1));
        need(n);
        palette = bytes.subarray(p, p + n);
        p += n;
      }
      need(1);
      const minCodeSize = bytes[p++];
      const data = readSubBlocks();
      frames.push({ left, top, width: w, height: h, interlaced: !!(fp & 0x40), palette, minCodeSize, data, ...gce });
      gce = { transparent: null, disposal: 0, delayCs: 0 };
    } else {
      // Stray byte (some encoders pad); stop if it is garbage at the very end.
      if (frames.length) break;
      throw new Error('bad GIF block');
    }
  }
  if (!frames.length || !width || !height) throw new Error('GIF has no frames');
  return { width, height, globalPalette, background, loopCount, frames };
}

/** Decode GIF LZW data into colour indices (`count` pixels). Missing data is left as index 0. */
export function lzwDecode(minCodeSize: number, data: Uint8Array, count: number): Uint8Array {
  const out = new Uint8Array(count);
  const clear = 1 << minCodeSize;
  const eoi = clear + 1;
  const prefix = new Int16Array(4096);
  const suffix = new Uint8Array(4096);
  const stack = new Uint8Array(4097);
  let codeSize = minCodeSize + 1;
  let next = eoi + 1;
  let old = -1;
  let first = 0;
  let bits = 0;
  let datum = 0;
  let o = 0;
  let i = 0;
  for (let c = 0; c < clear; c++) { prefix[c] = -1; suffix[c] = c; }
  while (o < count) {
    while (bits < codeSize) {
      if (i >= data.length) return out;
      datum |= data[i++] << bits;
      bits += 8;
    }
    const code = datum & ((1 << codeSize) - 1);
    datum >>= codeSize;
    bits -= codeSize;
    if (code === clear) { codeSize = minCodeSize + 1; next = eoi + 1; old = -1; continue; }
    if (code === eoi) break;
    if (old === -1) {
      if (code >= clear) return out;
      out[o++] = suffix[code];
      old = code;
      first = code;
      continue;
    }
    let cur = code;
    let sp = 0;
    if (code >= next) { stack[sp++] = first; cur = old; }
    while (cur >= clear) { stack[sp++] = suffix[cur]; cur = prefix[cur]; if (sp > 4096) return out; }
    first = suffix[cur];
    stack[sp++] = first;
    while (sp && o < count) out[o++] = stack[--sp];
    if (next < 4096) {
      prefix[next] = old;
      suffix[next] = first;
      next++;
      if (next === 1 << codeSize && codeSize < 12) codeSize++;
    }
    old = code;
  }
  return out;
}

/** Row order of an interlaced GIF image: passes 0,8,16.. then 4,12.. then 2,6.. then 1,3.. */
export function interlacedRows(h: number): number[] {
  const rows: number[] = [];
  for (const [start, step] of [[0, 8], [4, 8], [2, 4], [1, 2]]) for (let y = start; y < h; y += step) rows.push(y);
  return rows;
}

/** Browsers show delays of 0 or 1 hundredths of a second as 100 ms; do the same so the video matches. */
export const effectiveDelayMs = (cs: number) => (cs <= 1 ? 100 : cs * 10);

/** Compose frames onto the logical screen. The yielded buffer is reused: copy it if you keep it. */
export function* composeFrames(gif: ParsedGif): Generator<{ rgba: Uint8ClampedArray; delayMs: number; index: number }> {
  const { width: W, height: H } = gif;
  const canvas = new Uint8ClampedArray(W * H * 4);
  let restore: Uint8ClampedArray | null = null;
  let prev: GifFrameDesc | null = null;
  for (let fi = 0; fi < gif.frames.length; fi++) {
    const f = gif.frames[fi];
    if (prev) {
      if (prev.disposal === 2) clearRect(canvas, W, H, prev);
      else if (prev.disposal === 3 && restore) canvas.set(restore);
    }
    restore = f.disposal === 3 ? canvas.slice() : null;
    const pal = f.palette || gif.globalPalette;
    const idx = lzwDecode(f.minCodeSize, f.data, f.width * f.height);
    const rows = f.interlaced ? interlacedRows(f.height) : null;
    if (pal) {
      for (let r = 0; r < f.height; r++) {
        const y = f.top + (rows ? rows[r] : r);
        if (y >= H) continue;
        for (let x = 0; x < f.width; x++) {
          const X = f.left + x;
          if (X >= W) continue;
          const ci = idx[r * f.width + x];
          if (ci === f.transparent) continue;
          const o = (y * W + X) * 4;
          canvas[o] = pal[ci * 3] ?? 0;
          canvas[o + 1] = pal[ci * 3 + 1] ?? 0;
          canvas[o + 2] = pal[ci * 3 + 2] ?? 0;
          canvas[o + 3] = 255;
        }
      }
    }
    yield { rgba: canvas, delayMs: effectiveDelayMs(f.delayCs), index: fi };
    prev = f;
  }
}

function clearRect(c: Uint8ClampedArray, W: number, H: number, f: GifFrameDesc) {
  for (let y = f.top; y < Math.min(H, f.top + f.height); y++) c.fill(0, (y * W + f.left) * 4, (y * W + Math.min(W, f.left + f.width)) * 4);
}

/** Plain words for the loop setting. */
export function loopText(loopCount: number | null): string {
  if (loopCount === null) return 'plays once (no loop setting)';
  if (loopCount === 0) return 'loops forever';
  return `repeats ${loopCount} ${loopCount === 1 ? 'time' : 'times'}`;
}

/** Total play time of one pass, in milliseconds. */
export const gifDurationMs = (gif: ParsedGif) => gif.frames.reduce((n, f) => n + effectiveDelayMs(f.delayCs), 0);
