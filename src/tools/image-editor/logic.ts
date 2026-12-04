/**
 * The image editor's pure maths: the edit state, orientation changes, colour matrices, sharpening,
 * region blur and pixelate, history, and the words for the statement. No DOM, safe in workers.
 *
 * Coordinates: overlays and the crop box live in "oriented space", the full-size image after quarter turns
 * and flips (straighten does not change it, the picture zooms to cover the frame instead).
 */

export interface Pt { x: number; y: number }
export interface Rect { x: number; y: number; w: number; h: number }
export interface Size { w: number; h: number }

export interface Adjust { brightness: number; contrast: number; saturation: number; exposure: number; warmth: number; sharpen: number }
export const NO_ADJUST: Adjust = { brightness: 0, contrast: 0, saturation: 0, exposure: 0, warmth: 0, sharpen: 0 };

export type FilterId = 'none' | 'mono' | 'sepia' | 'punch' | 'fade' | 'warm' | 'cool' | 'noir' | 'vivid' | 'invert';
export const FILTERS: { id: FilterId; label: string }[] = [
  { id: 'none', label: 'Original' }, { id: 'mono', label: 'Grayscale' }, { id: 'sepia', label: 'Sepia' },
  { id: 'punch', label: 'High contrast' }, { id: 'fade', label: 'Fade' }, { id: 'vivid', label: 'Vivid' },
  { id: 'warm', label: 'Warm' }, { id: 'cool', label: 'Cool' }, { id: 'noir', label: 'Noir' }, { id: 'invert', label: 'Invert' },
];

export type FontId = 'sans' | 'serif' | 'mono' | 'display';
/** System font stacks only, so the page and the export worker draw the same letters. */
export const FONTS: Record<FontId, { label: string; css: string }> = {
  sans: { label: 'Sans', css: 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif' },
  serif: { label: 'Serif', css: 'Georgia, "Times New Roman", Times, serif' },
  mono: { label: 'Mono', css: 'ui-monospace, Menlo, Consolas, "Courier New", monospace' },
  display: { label: 'Poster', css: 'Impact, "Arial Black", "Helvetica Neue", Arial, sans-serif' },
};
export type TextStyle = 'plain' | 'shadow' | 'outline' | 'box';

export interface TextItem {
  kind: 'text'; id: string; x: number; y: number; text: string; size: number; color: string; font: FontId;
  bold: boolean; opacity: number; style: TextStyle;
  /** Repeat across the whole picture (a watermark). Gap is in multiples of the text size. */
  tile?: { angle: number; gap: number };
}
interface StrokeBase { id: string; points: Pt[]; color: string; width: number }
interface ShapeBase { id: string; a: Pt; b: Pt; color: string; width: number }
export type StrokeItem = (StrokeBase & { kind: 'pen' }) | (StrokeBase & { kind: 'highlight' });
export type ShapeItem = (ShapeBase & { kind: 'arrow' }) | (ShapeBase & { kind: 'rect' });
export interface RedactItem { kind: 'redact'; id: string; rect: Rect; mode: 'blur' | 'pixelate'; strength: number }
export type Item = TextItem | StrokeItem | ShapeItem | RedactItem;

export interface EditState {
  quarter: number; flipH: boolean; flipV: boolean; straighten: number;
  crop: Rect | null; resize: Size | null;
  adjust: Adjust; filter: FilterId; filterAmount: number;
  items: Item[];
}

export type OutKind = 'jpeg' | 'png' | 'webp';
export const MIME: Record<OutKind, string> = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

export const freshState = (): EditState => ({
  quarter: 0, flipH: false, flipV: false, straighten: 0, crop: null, resize: null,
  adjust: { ...NO_ADJUST }, filter: 'none', filterAmount: 100, items: [],
});

export const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
export const sameState = (a: EditState, b: EditState) => JSON.stringify(a) === JSON.stringify(b);
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

let seq = 0;
export const newId = (p = 'i') => `${p}${Date.now().toString(36)}${(++seq).toString(36)}`;

// Geometry ------------------------------------------------------------------------------------------

export const normQuarter = (q: number) => ((q % 4) + 4) % 4;

/** Size of the image after quarter turns. */
export function orientedSize(full: Size, quarter: number): Size {
  return normQuarter(quarter) % 2 ? { w: full.h, h: full.w } : { w: full.w, h: full.h };
}

/** Zoom needed so a picture of W x H turned by `deg` still covers the whole W x H frame. */
export function coverScale(W: number, H: number, deg: number): number {
  const t = (Math.abs(deg) * Math.PI) / 180;
  const c = Math.cos(t), s = Math.sin(t);
  return Math.max((W * c + H * s) / W, (W * s + H * c) / H);
}

const normRect = (a: Pt, b: Pt): Rect => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) });

/** Map every point of the state (crop, overlays) through f. */
function mapState(s: EditState, f: (p: Pt) => Pt): EditState {
  const r = (q: Rect) => normRect(f({ x: q.x, y: q.y }), f({ x: q.x + q.w, y: q.y + q.h }));
  return {
    ...s,
    crop: s.crop ? r(s.crop) : null,
    items: s.items.map((it): Item => {
      if (it.kind === 'text') { const p = f(it); return { ...it, x: p.x, y: p.y }; }
      if (it.kind === 'pen' || it.kind === 'highlight') return { ...it, points: it.points.map(f) };
      if (it.kind === 'redact') return { ...it, rect: r(it.rect) };
      return { ...it, a: f(it.a), b: f(it.b) };
    }),
  };
}

/**
 * Turn the whole picture a quarter turn (dir 1 clockwise, -1 counterclockwise). The crop, text and marks
 * turn with it. A flipped picture keeps looking flipped: a mirror then a turn equals the other mirror after it.
 */
export function rotateState(s: EditState, full: Size, dir: 1 | -1): EditState {
  const { w: W, h: H } = orientedSize(full, s.quarter);
  const f = dir === 1 ? (p: Pt) => ({ x: H - p.y, y: p.x }) : (p: Pt) => ({ x: p.y, y: W - p.x });
  const m = mapState(s, f);
  const resize = s.resize ? { w: s.resize.h, h: s.resize.w } : null;
  return { ...m, quarter: normQuarter(s.quarter + dir), flipH: s.flipV, flipV: s.flipH, resize };
}

/** Mirror the whole picture left to right ('h') or top to bottom ('v'). Straighten changes sign. */
export function flipState(s: EditState, full: Size, axis: 'h' | 'v'): EditState {
  const { w: W, h: H } = orientedSize(full, s.quarter);
  const m = mapState(s, axis === 'h' ? (p) => ({ x: W - p.x, y: p.y }) : (p) => ({ x: p.x, y: H - p.y }));
  return { ...m, flipH: axis === 'h' ? !s.flipH : s.flipH, flipV: axis === 'v' ? !s.flipV : s.flipV, straighten: s.straighten ? -s.straighten : 0 };
}

/** The part of the oriented image that is kept. */
export function cropOf(s: EditState, full: Size): Rect {
  const o = orientedSize(full, s.quarter);
  if (!s.crop) return { x: 0, y: 0, w: o.w, h: o.h };
  const x = clamp(s.crop.x, 0, o.w - 1), y = clamp(s.crop.y, 0, o.h - 1);
  return { x, y, w: clamp(s.crop.w, 1, o.w - x), h: clamp(s.crop.h, 1, o.h - y) };
}

/** Final pixel size: the resize if set, otherwise the crop at full resolution. */
export function outputSize(s: EditState, full: Size): Size {
  if (s.resize) return { w: Math.max(1, Math.round(s.resize.w)), h: Math.max(1, Math.round(s.resize.h)) };
  const c = cropOf(s, full);
  return { w: Math.max(1, Math.round(c.w)), h: Math.max(1, Math.round(c.h)) };
}

/** Fit a size inside a long side, never enlarging. */
export function fitLong(w: number, h: number, max: number): Size {
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

/** Keep a resize's ratio after the crop changes (the width stays). */
export function resizeForCrop(resize: Size | null, crop: Rect, locked: boolean): Size | null {
  if (!resize || !locked) return resize;
  return { w: resize.w, h: Math.max(1, Math.round((resize.w * crop.h) / crop.w)) };
}

export function rectContains(r: Rect, p: Pt, pad = 0): boolean {
  return p.x >= r.x - pad && p.x <= r.x + r.w + pad && p.y >= r.y - pad && p.y <= r.y + r.h + pad;
}

/** Box around a text item, given the measured width of each line at its size. */
export function textBox(it: Pick<TextItem, 'x' | 'y' | 'size'>, lineWidths: number[]): Rect {
  const lh = it.size * 1.2;
  const w = Math.max(it.size * 0.5, ...lineWidths), h = lh * Math.max(1, lineWidths.length);
  const pad = it.size * 0.3;
  return { x: it.x - w / 2 - pad, y: it.y - h / 2 - pad, w: w + pad * 2, h: h + pad * 2 };
}

/** Bounds of a mark (for hit tests and selection boxes). */
export function itemBounds(it: Exclude<Item, TextItem>): Rect {
  if (it.kind === 'redact') return it.rect;
  const pts = it.kind === 'pen' || it.kind === 'highlight' ? it.points : [it.a, it.b];
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const pad = it.width / 2;
  const x = Math.min(...xs) - pad, y = Math.min(...ys) - pad;
  return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y };
}

/** Points of an arrow head at b (two short lines), for a line of the given width. */
export function arrowHead(a: Pt, b: Pt, width: number): [Pt, Pt] {
  const len = Math.max(10, width * 4.5);
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const spread = (28 * Math.PI) / 180;
  return [
    { x: b.x - len * Math.cos(ang - spread), y: b.y - len * Math.sin(ang - spread) },
    { x: b.x - len * Math.cos(ang + spread), y: b.y - len * Math.sin(ang + spread) },
  ];
}

/** Drop points closer than `min` to the last kept one, so long pen strokes stay small. */
export function simplify(points: Pt[], min: number): Pt[] {
  if (points.length < 3) return points.slice();
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const l = out[out.length - 1];
    if (Math.hypot(points[i].x - l.x, points[i].y - l.y) >= min) out.push(points[i]);
  }
  out.push(points[points.length - 1]);
  return out;
}

// Colour --------------------------------------------------------------------------------------------

/** A 3 x 4 colour matrix in 0 to 255 units: out = M * [r, g, b, 1]. Row-major, 12 numbers. */
export type Matrix = number[];
export const IDENTITY: Matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

/** a then b (b applied to the output of a). */
export function compose(a: Matrix, b: Matrix): Matrix {
  const o: number[] = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      let v = b[r * 4] * a[c] + b[r * 4 + 1] * a[4 + c] + b[r * 4 + 2] * a[8 + c];
      if (c === 3) v += b[r * 4 + 3];
      o.push(v);
    }
  }
  return o;
}

const LR = 0.2126, LG = 0.7152, LB = 0.0722;
export const scaleM = (k: number): Matrix => [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0];
export const offsetM = (d: number): Matrix => [1, 0, 0, d, 0, 1, 0, d, 0, 0, 1, d];
export const contrastM = (k: number): Matrix => { const d = 128 * (1 - k); return [k, 0, 0, d, 0, k, 0, d, 0, 0, k, d]; };
export function saturationM(s: number): Matrix {
  const r = (1 - s) * LR, g = (1 - s) * LG, b = (1 - s) * LB;
  return [r + s, g, b, 0, r, g + s, b, 0, r, g, b + s, 0];
}
export const warmthM = (t: number): Matrix => [1 + 0.14 * t, 0, 0, 6 * t, 0, 1 + 0.02 * t, 0, 0, 0, 0, 1 - 0.14 * t, -6 * t];
/** Negative: each channel becomes 255 minus itself. */
export const INVERT: Matrix = [-1, 0, 0, 255, 0, -1, 0, 255, 0, 0, -1, 255];
export const SEPIA: Matrix = [0.393, 0.769, 0.189, 0, 0.349, 0.686, 0.168, 0, 0.272, 0.534, 0.131, 0];

export function filterMatrix(id: FilterId): Matrix {
  switch (id) {
    case 'mono': return saturationM(0);
    case 'sepia': return SEPIA;
    case 'invert': return INVERT;
    case 'punch': return compose(contrastM(1.45), saturationM(1.1));
    case 'fade': return compose(compose(saturationM(0.75), contrastM(0.78)), offsetM(18));
    case 'vivid': return compose(saturationM(1.45), contrastM(1.08));
    case 'warm': return compose(warmthM(0.9), offsetM(4));
    case 'cool': return warmthM(-0.9);
    case 'noir': return compose(compose(saturationM(0), contrastM(1.55)), offsetM(-8));
    default: return IDENTITY;
  }
}

const lerpM = (a: Matrix, b: Matrix, t: number): Matrix => a.map((v, i) => v + (b[i] - v) * t);

/** Filter first (at its strength), then the sliders: exposure, brightness, contrast, saturation, warmth. */
export function buildMatrix(adj: Adjust, filter: FilterId, amount = 100): Matrix {
  let m = filter === 'none' ? IDENTITY : lerpM(IDENTITY, filterMatrix(filter), clamp(amount, 0, 100) / 100);
  if (adj.exposure) m = compose(m, scaleM(2 ** (adj.exposure / 100)));
  if (adj.brightness) m = compose(m, offsetM(adj.brightness * 0.8));
  if (adj.contrast) m = compose(m, contrastM(1 + adj.contrast / 100));
  if (adj.saturation) m = compose(m, saturationM(1 + adj.saturation / 100));
  if (adj.warmth) m = compose(m, warmthM(adj.warmth / 100));
  return m;
}

export const isIdentity = (m: Matrix) => m.every((v, i) => Math.abs(v - IDENTITY[i]) < 1e-6);

/** Apply a colour matrix in place to RGBA bytes (alpha untouched). */
export function applyMatrix(d: Uint8ClampedArray, m: Matrix): void {
  const [a, b, c, o1, e, f, g, o2, i, j, k, o3] = m;
  for (let p = 0; p < d.length; p += 4) {
    const r = d[p], gg = d[p + 1], bb = d[p + 2];
    d[p] = a * r + b * gg + c * bb + o1;
    d[p + 1] = e * r + f * gg + g * bb + o2;
    d[p + 2] = i * r + j * gg + k * bb + o3;
  }
}

/** Sharpen with a 3 x 3 unsharp kernel. amount 0 to 100. Edge rows and columns are copied. Returns a new array. */
export function sharpen(src: Uint8ClampedArray, w: number, h: number, amount: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src);
  const a = (clamp(amount, 0, 100) / 100) * 0.6;
  if (!a || w < 3 || h < 3) return out;
  const row = w * 4;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * row + x * 4;
      for (let ch = 0; ch < 3; ch++) {
        const q = p + ch;
        out[q] = src[q] * (1 + 4 * a) - a * (src[q - 4] + src[q + 4] + src[q - row] + src[q + row]);
      }
    }
  }
  return out;
}

// Hiding regions --------------------------------------------------------------------------------------

/** Block size in oriented pixels for a strength of 1 to 100 on an image whose long side is `long`. */
export function redactBlock(strength: number, long: number): number {
  return Math.max(4, Math.round(2 + (clamp(strength, 1, 100) / 100) * 0.05 * long));
}

/** Replace every block of `size` pixels (aligned to the region's top left) with its average colour. In place. */
export function pixelate(d: Uint8ClampedArray, w: number, h: number, size: number): void {
  const s = Math.max(1, Math.round(size));
  for (let by = 0; by < h; by += s) {
    for (let bx = 0; bx < w; bx += s) {
      const x1 = Math.min(w, bx + s), y1 = Math.min(h, by + s);
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let y = by; y < y1; y++) for (let x = bx; x < x1; x++) { const p = (y * w + x) * 4; r += d[p]; g += d[p + 1]; b += d[p + 2]; a += d[p + 3]; n++; }
      r /= n; g /= n; b /= n; a /= n;
      for (let y = by; y < y1; y++) for (let x = bx; x < x1; x++) { const p = (y * w + x) * 4; d[p] = r; d[p + 1] = g; d[p + 2] = b; d[p + 3] = a; }
    }
  }
}

/** Box blur of radius r, horizontal then vertical, edges clamped to the region. In place. */
export function boxBlur(d: Uint8ClampedArray, w: number, h: number, r: number): void {
  const rad = Math.max(0, Math.round(r));
  if (!rad) return;
  const tmp = new Float32Array(Math.max(w, h) * 4);
  const pass = (len: number, count: number, idx: (i: number, k: number) => number) => {
    for (let k = 0; k < count; k++) {
      for (let i = 0; i < len; i++) { const p = idx(i, k); tmp[i * 4] = d[p]; tmp[i * 4 + 1] = d[p + 1]; tmp[i * 4 + 2] = d[p + 2]; tmp[i * 4 + 3] = d[p + 3]; }
      const sum = [0, 0, 0, 0];
      const at = (i: number) => clamp(i, 0, len - 1) * 4;
      for (let i = -rad; i <= rad; i++) { const q = at(i); for (let c = 0; c < 4; c++) sum[c] += tmp[q + c]; }
      const n = rad * 2 + 1;
      for (let i = 0; i < len; i++) {
        const p = idx(i, k);
        for (let c = 0; c < 4; c++) d[p + c] = sum[c] / n;
        const add = at(i + rad + 1), sub = at(i - rad);
        for (let c = 0; c < 4; c++) sum[c] += tmp[add + c] - tmp[sub + c];
      }
    }
  };
  pass(w, h, (i, k) => (k * w + i) * 4);
  pass(h, w, (i, k) => (i * w + k) * 4);
}

/**
 * Hide a region: pixelate to blocks, and for blur smooth those blocks out. Detail finer than a block is gone
 * either way, since every block starts from one average colour.
 */
export function redactPixels(d: Uint8ClampedArray, w: number, h: number, mode: 'blur' | 'pixelate', block: number): void {
  pixelate(d, w, h, block);
  if (mode === 'blur') { const r = Math.max(1, Math.round(block / 2)); boxBlur(d, w, h, r); boxBlur(d, w, h, r); boxBlur(d, w, h, r); }
}

// History -------------------------------------------------------------------------------------------

export interface History { past: EditState[]; present: EditState; future: EditState[] }
export const historyOf = (s: EditState): History => ({ past: [], present: clone(s), future: [] });

/** Record a new state. Same as the present does nothing. Keeps at most `limit` steps back. */
export function record(h: History, s: EditState, limit = 80): History {
  if (sameState(h.present, s)) return h;
  const past = [...h.past, h.present];
  return { past: past.slice(Math.max(0, past.length - limit)), present: clone(s), future: [] };
}
export function undo(h: History): History {
  if (!h.past.length) return h;
  return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] };
}
export function redo(h: History): History {
  if (!h.future.length) return h;
  return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) };
}

// Words ---------------------------------------------------------------------------------------------

const signed = (v: number) => (v > 0 ? `+${v}` : String(v));
const ADJ_LABEL: Record<keyof Adjust, string> = { brightness: 'brightness', contrast: 'contrast', saturation: 'saturation', exposure: 'exposure', warmth: 'warmth', sharpen: 'sharpen' };

/** One line per kind of edit, for the statement. */
export function describeEdits(s: EditState, full: Size): { label: string; value: string }[] {
  const lines: { label: string; value: string }[] = [];
  const turn = normQuarter(s.quarter) * 90;
  const geo: string[] = [];
  if (turn) geo.push(`turned ${turn}°`);
  if (s.flipH) geo.push('flipped left to right');
  if (s.flipV) geo.push('flipped top to bottom');
  if (s.straighten) geo.push(`straightened ${signed(s.straighten)}°`);
  if (geo.length) lines.push({ label: 'Orientation', value: geo.join(', ') });
  if (s.crop) { const c = cropOf(s, full); lines.push({ label: 'Crop', value: `${Math.round(c.w)} × ${Math.round(c.h)}` }); }
  if (s.filter !== 'none') lines.push({ label: 'Filter', value: `${FILTERS.find((f) => f.id === s.filter)?.label}${s.filterAmount < 100 ? ` at ${s.filterAmount}%` : ''}` });
  const adj = (Object.keys(ADJ_LABEL) as (keyof Adjust)[]).filter((k) => s.adjust[k]).map((k) => `${ADJ_LABEL[k]} ${signed(s.adjust[k])}`);
  if (adj.length) lines.push({ label: 'Adjustments', value: adj.join(', ') });
  const count = (k: Item['kind'][]) => s.items.filter((i) => k.includes(i.kind)).length;
  const texts = count(['text']), marks = count(['pen', 'highlight', 'arrow', 'rect']), hidden = count(['redact']);
  if (texts) lines.push({ label: 'Text', value: texts === 1 ? '1 text' : `${texts} texts` });
  if (marks) lines.push({ label: 'Drawing', value: marks === 1 ? '1 mark' : `${marks} marks` });
  if (hidden) lines.push({ label: 'Hidden regions', value: String(hidden) });
  if (s.resize) lines.push({ label: 'Resize', value: `${Math.round(s.resize.w)} × ${Math.round(s.resize.h)}` });
  return lines;
}
