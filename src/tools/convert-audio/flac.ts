/**
 * A small FLAC encoder (lossless). No browser can encode FLAC through WebCodecs yet, so HelpyTools writes it itself.
 * Fixed block size of 4096 samples, fixed linear predictors (orders 0 to 4), partitioned Rice coding,
 * and stereo decorrelation (left/side, right/side or mid/side, whichever is smallest per block).
 * Format reference: https://xiph.org/flac/format.html (RFC 9639).
 */
import { quantize } from './wav';

const BLOCK = 4096;
const POW2 = Array.from({ length: 64 }, (_, i) => 2 ** i);

class BitWriter {
  buf: Uint8Array;
  pos = 0;
  private acc = 0;
  private bits = 0;
  constructor(size: number) { this.buf = new Uint8Array(Math.max(1024, size)); }
  private ensure(n: number) {
    if (this.pos + n <= this.buf.length) return;
    const next = new Uint8Array(Math.max(this.buf.length * 2, this.pos + n + 1024));
    next.set(this.buf.subarray(0, this.pos));
    this.buf = next;
  }
  /** Write the low `n` bits (n <= 32) of a non-negative value. */
  write(value: number, n: number) {
    if (n === 0) return;
    this.ensure(8);
    this.acc = this.acc * POW2[n] + value;
    this.bits += n;
    while (this.bits >= 8) {
      this.bits -= 8;
      const byte = Math.floor(this.acc / POW2[this.bits]);
      this.buf[this.pos++] = byte;
      this.acc -= byte * POW2[this.bits];
    }
  }
  writeSigned(v: number, n: number) { this.write(v < 0 ? v + POW2[n] : v, n); }
  /** q zero bits followed by a one bit. */
  unary(q: number) {
    while (q >= 24) { this.write(0, 24); q -= 24; }
    this.write(1, q + 1);
  }
  align() { if (this.bits) this.write(0, 8 - this.bits); }
  bytes() { return this.buf.subarray(0, this.pos); }
}

const CRC8 = new Uint8Array(256);
const CRC16 = new Uint16Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) c = c & 0x80 ? ((c << 1) ^ 0x07) & 0xff : (c << 1) & 0xff;
  CRC8[i] = c;
  let d = i << 8;
  for (let j = 0; j < 8; j++) d = d & 0x8000 ? ((d << 1) ^ 0x8005) & 0xffff : (d << 1) & 0xffff;
  CRC16[i] = d;
}
export function crc8(b: Uint8Array, from: number, to: number): number { let c = 0; for (let i = from; i < to; i++) c = CRC8[c ^ b[i]]; return c; }
export function crc16(b: Uint8Array, from: number, to: number): number { let c = 0; for (let i = from; i < to; i++) c = ((c << 8) & 0xffff) ^ CRC16[(c >> 8) ^ b[i]]; return c; }

/** Residual of the fixed predictor of the given order, for samples order..n-1. */
function fixedResidual(x: Int32Array, order: number, out: Int32Array): void {
  const n = x.length;
  for (let i = order; i < n; i++) {
    let e: number;
    switch (order) {
      case 0: e = x[i]; break;
      case 1: e = x[i] - x[i - 1]; break;
      case 2: e = x[i] - 2 * x[i - 1] + x[i - 2]; break;
      case 3: e = x[i] - 3 * x[i - 1] + 3 * x[i - 2] - x[i - 3]; break;
      default: e = x[i] - 4 * x[i - 1] + 6 * x[i - 2] - 4 * x[i - 3] + x[i - 4];
    }
    out[i - order] = e;
  }
}

const zig = (v: number) => (v >= 0 ? 2 * v : -2 * v - 1);

/** Bits for a Rice partition with parameter k. */
function riceCost(res: Int32Array, from: number, to: number, k: number): number {
  let s = 0;
  for (let i = from; i < to; i++) s += Math.floor(zig(res[i]) / POW2[k]);
  return s + (to - from) * (k + 1);
}

function bestK(res: Int32Array, from: number, to: number, maxK: number): { k: number; bits: number } {
  const n = to - from;
  if (n <= 0) return { k: 0, bits: 0 };
  let sum = 0;
  for (let i = from; i < to; i++) sum += zig(res[i]);
  const mean = sum / n;
  const est = mean > 1 ? Math.min(maxK, Math.max(0, Math.floor(Math.log2(mean)))) : 0;
  let best = { k: est, bits: riceCost(res, from, to, est) };
  for (const k of [est - 1, est + 1]) {
    if (k < 0 || k > maxK) continue;
    const b = riceCost(res, from, to, k);
    if (b < best.bits) best = { k, bits: b };
  }
  return best;
}

interface ResidualPlan { porder: number; ks: number[]; bits: number; wide: boolean }

/** Choose the partition order and Rice parameters for a residual of `count` values (block of `bs`, predictor `order`). */
function planResidual(res: Int32Array, count: number, bs: number, order: number): ResidualPlan {
  let best: ResidualPlan | null = null;
  for (let po = 0; po <= 8; po++) {
    const parts = 1 << po;
    if (bs % parts) break;
    const psize = bs / parts;
    if (psize <= order) break;
    const ks: number[] = [];
    let bits = 0;
    let wide = false;
    let start = 0;
    for (let p = 0; p < parts; p++) {
      const len = p === 0 ? psize - order : psize;
      const r = bestK(res, start, Math.min(count, start + len), 30);
      ks.push(r.k); bits += r.bits; if (r.k > 14) wide = true;
      start += len;
    }
    bits += parts * (wide ? 5 : 4) + 6;
    if (!best || bits < best.bits) best = { porder: po, ks, bits, wide };
  }
  return best!;
}

interface SubframePlan { kind: 'constant' | 'verbatim' | 'fixed'; order: number; bits: number; res?: Int32Array; plan?: ResidualPlan }

function planSubframe(x: Int32Array, bps: number, scratch: Int32Array[]): SubframePlan {
  const n = x.length;
  let constant = true;
  for (let i = 1; i < n; i++) if (x[i] !== x[0]) { constant = false; break; }
  if (constant) return { kind: 'constant', order: 0, bits: bps };
  let best: SubframePlan = { kind: 'verbatim', order: 0, bits: n * bps };
  // Pick the predictor order by the smallest absolute residual sum, then cost it exactly.
  let bestOrder = 0;
  let bestSum = Infinity;
  const maxOrder = Math.min(4, n - 1);
  for (let o = 0; o <= maxOrder; o++) {
    fixedResidual(x, o, scratch[o]);
    let s = 0;
    for (let i = 0; i < n - o; i++) s += Math.abs(scratch[o][i]);
    if (s < bestSum) { bestSum = s; bestOrder = o; }
  }
  const res = scratch[bestOrder];
  const plan = planResidual(res, n - bestOrder, n, bestOrder);
  const bits = bestOrder * bps + plan.bits;
  if (bits < best.bits) best = { kind: 'fixed', order: bestOrder, bits, res, plan };
  return best;
}

function writeSubframe(w: BitWriter, x: Int32Array, bps: number, sp: SubframePlan) {
  if (sp.kind === 'constant') { w.write(0, 8); w.writeSigned(x[0], bps); return; }
  if (sp.kind === 'verbatim') { w.write(0b00000010, 8); for (let i = 0; i < x.length; i++) w.writeSigned(x[i], bps); return; }
  w.write(0, 1); w.write(0b001000 | sp.order, 6); w.write(0, 1);
  for (let i = 0; i < sp.order; i++) w.writeSigned(x[i], bps);
  const plan = sp.plan!;
  const res = sp.res!;
  w.write(plan.wide ? 1 : 0, 2);
  w.write(plan.porder, 4);
  const parts = 1 << plan.porder;
  const psize = x.length / parts;
  let start = 0;
  for (let p = 0; p < parts; p++) {
    const len = p === 0 ? psize - sp.order : psize;
    const k = plan.ks[p];
    w.write(k, plan.wide ? 5 : 4);
    for (let i = start; i < start + len; i++) {
      const u = zig(res[i]);
      const q = Math.floor(u / POW2[k]);
      w.unary(q);
      if (k) w.write(u - q * POW2[k], k);
    }
    start += len;
  }
}

function writeUtf8Number(w: BitWriter, v: number) {
  if (v < 0x80) { w.write(v, 8); return; }
  const bytes: number[] = [];
  let n = v;
  let lead = 0;
  // Number of continuation bytes needed.
  const limits = [0x800, 0x10000, 0x200000, 0x4000000, 0x80000000];
  let extra = 1;
  while (extra <= limits.length && n >= limits[extra - 1]) extra++;
  for (let i = 0; i < extra; i++) { bytes.unshift(0x80 | (n & 0x3f)); n = Math.floor(n / 64); }
  lead = (0xff00 >> (extra + 1)) & 0xff;
  w.write(lead | n, 8);
  for (const b of bytes) w.write(b, 8);
}

/** Encode planar float channels (1 to 8) to a FLAC file at 16 or 24 bits per sample. */
export function encodeFlac(channels: Float32Array[], sampleRate: number, bits: 16 | 24 = 16): Uint8Array {
  const nch = channels.length;
  if (nch < 1 || nch > 8) throw new Error('FLAC supports 1 to 8 channels.');
  const total = channels[0].length;
  const ints = channels.map((ch) => { const a = new Int32Array(ch.length); for (let i = 0; i < ch.length; i++) a[i] = quantize(ch[i], bits); return a; });
  const w = new BitWriter(Math.ceil(total * nch * (bits + 1) / 8) + Math.ceil(total / BLOCK) * (32 + nch * 8) + 128);
  // Stream marker and STREAMINFO (last metadata block).
  for (const c of 'fLaC') w.write(c.charCodeAt(0), 8);
  w.write(1, 1); w.write(0, 7); w.write(34, 24);
  w.write(BLOCK, 16); w.write(BLOCK, 16);
  const frameSizeAt = w.pos; // min and max frame size patched below
  w.write(0, 24); w.write(0, 24);
  w.write(sampleRate, 20); w.write(nch - 1, 3); w.write(bits - 1, 5);
  w.write(Math.floor(total / POW2[32]), 4); w.write(total % POW2[32] >>> 0, 32);
  for (let i = 0; i < 16; i++) w.write(0, 8); // MD5 not computed (allowed: all zero means unknown)

  const scratch = Array.from({ length: 5 }, () => new Int32Array(BLOCK));
  const scratch2 = Array.from({ length: 5 }, () => new Int32Array(BLOCK));
  let minFrame = Infinity;
  let maxFrame = 0;
  let frameNo = 0;
  for (let start = 0; start < total; start += BLOCK, frameNo++) {
    const bs = Math.min(BLOCK, total - start);
    const blocks = ints.map((a) => a.subarray(start, start + bs));
    // Channel assignment: independent, or a stereo decorrelation that costs fewer bits.
    let assignment = nch - 1;
    let subs: { x: Int32Array; bps: number }[] = blocks.map((x) => ({ x, bps: bits }));
    if (nch === 2) {
      const L = blocks[0];
      const R = blocks[1];
      const side = new Int32Array(bs);
      const mid = new Int32Array(bs);
      for (let i = 0; i < bs; i++) { side[i] = L[i] - R[i]; mid[i] = (L[i] + R[i]) >> 1; }
      const cost = (x: Int32Array, b: number) => planSubframe(x, b, scratch2).bits;
      const cL = cost(L, bits);
      const cR = cost(R, bits);
      const cS = cost(side, bits + 1);
      const cM = cost(mid, bits);
      const options = [
        { a: 1, c: cL + cR, s: [{ x: L, bps: bits }, { x: R, bps: bits }] },
        { a: 8, c: cL + cS, s: [{ x: L, bps: bits }, { x: side, bps: bits + 1 }] },
        { a: 9, c: cS + cR, s: [{ x: side, bps: bits + 1 }, { x: R, bps: bits }] },
        { a: 10, c: cM + cS, s: [{ x: mid, bps: bits }, { x: side, bps: bits + 1 }] },
      ];
      options.sort((p, q) => p.c - q.c);
      assignment = options[0].a;
      subs = options[0].s;
    }
    w.align();
    const frameStart = w.pos;
    w.write(0b11111111111110, 14); w.write(0, 1); w.write(0, 1);
    const sizeCode = bs === BLOCK ? 12 : 7;
    w.write(sizeCode, 4); w.write(0, 4); // sample rate from STREAMINFO
    w.write(assignment, 4); w.write(0, 3); w.write(0, 1); // sample size from STREAMINFO
    writeUtf8Number(w, frameNo);
    if (sizeCode === 7) w.write(bs - 1, 16);
    w.write(crc8(w.buf, frameStart, w.pos), 8);
    for (const s of subs) writeSubframe(w, s.x, s.bps, planSubframe(s.x, s.bps, scratch));
    w.align();
    w.write(crc16(w.buf, frameStart, w.pos), 16);
    const size = w.pos - frameStart;
    if (size < minFrame) minFrame = size;
    if (size > maxFrame) maxFrame = size;
  }
  const out = w.bytes();
  if (maxFrame) {
    const put24 = (o: number, v: number) => { out[o] = (v >> 16) & 255; out[o + 1] = (v >> 8) & 255; out[o + 2] = v & 255; };
    put24(frameSizeAt, minFrame); put24(frameSizeAt + 3, maxFrame);
  }
  return out;
}

/** Read STREAMINFO from a FLAC file (for tests and probing). */
export function readFlacInfo(b: Uint8Array): { sampleRate: number; channels: number; bitsPerSample: number; totalSamples: number } | null {
  if (b.length < 42 || String.fromCharCode(b[0], b[1], b[2], b[3]) !== 'fLaC') return null;
  const o = 8; // after marker and block header
  const sampleRate = (b[o + 10] << 12) | (b[o + 11] << 4) | (b[o + 12] >> 4);
  const channels = ((b[o + 12] >> 1) & 7) + 1;
  const bitsPerSample = (((b[o + 12] & 1) << 4) | (b[o + 13] >> 4)) + 1;
  const totalSamples = (b[o + 13] & 15) * POW2[32] + ((b[o + 14] << 24) >>> 0) + (b[o + 15] << 16) + (b[o + 16] << 8) + b[o + 17];
  return { sampleRate, channels, bitsPerSample, totalSamples };
}
