/**
 * Draw an edit state onto a 2D canvas. The same code runs on the page (preview, small) and in the export
 * worker (OffscreenCanvas, full size). Pixel work goes in strips so a big export can report progress and,
 * on the page fallback, let the browser breathe between strips.
 */
import {
  orientedSize, coverScale, cropOf, buildMatrix, isIdentity, applyMatrix, sharpen, redactBlock, redactPixels,
  arrowHead, FONTS, clamp, type EditState, type Item, type Rect, type Size, type TextItem,
} from './logic';

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface RenderOptions {
  /** Part of the oriented image to show; default the crop. */
  view?: Rect;
  /** Fill first (JPG has no transparency). */
  background?: string | null;
  /** Leave out text and marks (the crop view still shows them). */
  noItems?: boolean;
  /** An item still being drawn. */
  extra?: Item | null;
  /** Called between strips with 0 to 1. Return a promise to yield. */
  onStrip?: (p: number) => void | Promise<void>;
  strip?: number;
}

/** The plain picture: quarter turns, flips and straighten, mapped from oriented space into the canvas. */
function drawBase(g: Ctx, src: CanvasImageSource, full: Size, s: EditState, view: Rect, sx: number, sy: number) {
  const o = orientedSize(full, s.quarter);
  g.save();
  g.setTransform(sx, 0, 0, sy, -view.x * sx, -view.y * sy);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.translate(o.w / 2, o.h / 2);
  if (s.straighten) {
    g.rotate((s.straighten * Math.PI) / 180);
    const z = coverScale(o.w, o.h, s.straighten);
    g.scale(z, z);
  }
  g.scale(s.flipH ? -1 : 1, s.flipV ? -1 : 1);
  g.rotate((s.quarter * Math.PI) / 2);
  g.drawImage(src, -full.w / 2, -full.h / 2, full.w, full.h);
  g.restore();
}

/** Colour matrix and sharpen, strip by strip. Sharpen sees one row above and below each strip. */
async function pixelOps(g: Ctx, W: number, H: number, s: EditState, scale: number, o: RenderOptions) {
  const m = buildMatrix(s.adjust, s.filter, s.filterAmount);
  const sharp = s.adjust.sharpen > 0 ? s.adjust.sharpen * clamp(scale, 0.35, 1) : 0;
  const doM = !isIdentity(m);
  if (!doM && !sharp) return;
  const step = o.strip || 512;
  let prev: Uint8ClampedArray | null = null;
  for (let y0 = 0; y0 < H; y0 += step) {
    const rows = Math.min(step, H - y0);
    const extra = sharp && y0 + rows < H ? 1 : 0;
    const img = g.getImageData(0, y0, W, rows + extra);
    if (doM) applyMatrix(img.data, m);
    if (sharp) {
      const row = W * 4;
      const buf = new Uint8ClampedArray(row * (rows + 2));
      buf.set(prev || img.data.subarray(0, row), 0);
      buf.set(img.data.subarray(0, row * rows), row);
      buf.set(extra ? img.data.subarray(row * rows, row * (rows + 1)) : img.data.subarray(row * (rows - 1), row * rows), row * (rows + 1));
      prev = img.data.slice(row * (rows - 1), row * rows);
      const out = sharpen(buf, W, rows + 2, sharp);
      img.data.set(out.subarray(row, row * (rows + 1)), 0);
    }
    g.putImageData(img, 0, y0, 0, 0, W, rows);
    await o.onStrip?.(Math.min(1, (y0 + rows) / H));
  }
}

function setFont(g: Ctx, t: TextItem) {
  g.font = `${t.bold ? '700' : '400'} ${Math.max(1, t.size)}px ${FONTS[t.font]?.css || FONTS.sans.css}`;
}

/** Width of each line of a text item, in oriented pixels. */
export function measureLines(g: Ctx, t: TextItem): number[] {
  setFont(g, t);
  return t.text.split('\n').map((l) => g.measureText(l || ' ').width);
}

function drawTextBlock(g: Ctx, t: TextItem, cx: number, cy: number) {
  const lines = t.text.split('\n');
  const lh = t.size * 1.2;
  const top = cy - (lh * (lines.length - 1)) / 2;
  if (t.style === 'box') {
    const w = Math.max(...lines.map((l) => g.measureText(l || ' ').width));
    const pad = t.size * 0.35;
    g.save();
    g.fillStyle = isLight(t.color) ? 'rgba(20,18,14,0.78)' : 'rgba(251,249,244,0.88)';
    roundRect(g, cx - w / 2 - pad, top - lh / 2 - pad * 0.6, w + pad * 2, lh * lines.length + pad * 1.2, t.size * 0.18);
    g.fill();
    g.restore();
  }
  lines.forEach((l, i) => {
    const y = top + i * lh;
    if (t.style === 'outline') {
      g.save();
      g.lineJoin = 'round';
      g.lineWidth = Math.max(1, t.size * 0.12);
      g.strokeStyle = isLight(t.color) ? '#141210' : '#FBF9F4';
      g.strokeText(l, cx, y);
      g.restore();
    }
    if (t.style === 'shadow') {
      g.save();
      g.shadowColor = 'rgba(0,0,0,0.55)';
      g.shadowBlur = t.size * 0.18;
      g.shadowOffsetY = t.size * 0.05;
      g.fillText(l, cx, y);
      g.restore();
    } else g.fillText(l, cx, y);
  });
}

function drawText(g: Ctx, t: TextItem, area: Rect) {
  if (!t.text.trim()) return;
  g.save();
  setFont(g, t);
  g.globalAlpha = clamp(t.opacity, 0, 1);
  g.fillStyle = t.color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (t.tile) {
    const lines = t.text.split('\n');
    const w = Math.max(...lines.map((l) => g.measureText(l || ' ').width));
    const stepX = w + t.size * t.tile.gap, stepY = t.size * 1.2 * lines.length + t.size * t.tile.gap;
    const cx = area.x + area.w / 2, cy = area.y + area.h / 2;
    const reach = Math.hypot(area.w, area.h) / 2 + Math.max(stepX, stepY);
    g.translate(cx, cy);
    g.rotate((t.tile.angle * Math.PI) / 180);
    let row = 0;
    for (let y = -reach; y <= reach; y += stepY, row++) {
      const shift = row % 2 ? stepX / 2 : 0;
      for (let x = -reach - shift; x <= reach; x += stepX) drawTextBlock(g, t, x, y);
    }
  } else drawTextBlock(g, t, t.x, t.y);
  g.restore();
}

function drawMark(g: Ctx, it: Exclude<Item, TextItem | { kind: 'redact' }>) {
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = it.color;
  g.lineWidth = it.width;
  if (it.kind === 'pen' || it.kind === 'highlight') {
    if (it.kind === 'highlight') { g.globalAlpha = 0.38; g.globalCompositeOperation = 'multiply'; g.lineCap = 'butt'; }
    const p = it.points;
    g.beginPath();
    g.moveTo(p[0].x, p[0].y);
    if (p.length === 1) g.lineTo(p[0].x + 0.01, p[0].y);
    for (let i = 1; i < p.length - 1; i++) {
      const mx = (p[i].x + p[i + 1].x) / 2, my = (p[i].y + p[i + 1].y) / 2;
      g.quadraticCurveTo(p[i].x, p[i].y, mx, my);
    }
    if (p.length > 1) g.lineTo(p[p.length - 1].x, p[p.length - 1].y);
    g.stroke();
  } else if (it.kind === 'rect') {
    g.strokeRect(Math.min(it.a.x, it.b.x), Math.min(it.a.y, it.b.y), Math.abs(it.b.x - it.a.x), Math.abs(it.b.y - it.a.y));
  } else {
    const [l, r] = arrowHead(it.a, it.b, it.width);
    g.beginPath(); g.moveTo(it.a.x, it.a.y); g.lineTo(it.b.x, it.b.y); g.stroke();
    g.beginPath(); g.moveTo(l.x, l.y); g.lineTo(it.b.x, it.b.y); g.lineTo(r.x, r.y); g.stroke();
  }
  g.restore();
}

function redact(g: Ctx, it: Extract<Item, { kind: 'redact' }>, full: Size, s: EditState, view: Rect, sx: number, sy: number, W: number, H: number) {
  const o = orientedSize(full, s.quarter);
  const x0 = clamp(Math.floor((it.rect.x - view.x) * sx), 0, W), y0 = clamp(Math.floor((it.rect.y - view.y) * sy), 0, H);
  const x1 = clamp(Math.ceil((it.rect.x + it.rect.w - view.x) * sx), 0, W), y1 = clamp(Math.ceil((it.rect.y + it.rect.h - view.y) * sy), 0, H);
  if (x1 - x0 < 1 || y1 - y0 < 1) return;
  const block = Math.max(2, redactBlock(it.strength, Math.max(o.w, o.h)) * Math.min(sx, sy));
  const img = g.getImageData(x0, y0, x1 - x0, y1 - y0);
  redactPixels(img.data, img.width, img.height, it.mode, block);
  g.putImageData(img, x0, y0);
}

/** Render the edit into g (whose canvas size is the output size). */
export async function renderEdit(g: Ctx, src: CanvasImageSource, full: Size, s: EditState, o: RenderOptions = {}): Promise<void> {
  const W = g.canvas.width, H = g.canvas.height;
  const view = o.view || cropOf(s, full);
  const sx = W / view.w, sy = H / view.h;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, W, H);
  if (o.background) { g.fillStyle = o.background; g.fillRect(0, 0, W, H); }
  g.restore();
  drawBase(g, src, full, s, view, sx, sy);
  await pixelOps(g, W, H, s, Math.min(sx, sy), o);
  if (o.noItems) return;
  const items = o.extra ? [...s.items, o.extra] : s.items;
  for (const it of items) {
    if (it.kind === 'redact') { redact(g, it, full, s, view, sx, sy, W, H); continue; }
    g.save();
    g.setTransform(sx, 0, 0, sy, -view.x * sx, -view.y * sy);
    if (it.kind === 'text') drawText(g, it, view); else drawMark(g, it);
    g.restore();
  }
}

/** Is a #rrggbb colour light (so its outline or box should be dark)? */
export function isLight(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return true;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
  return 0.2126 * r + 0.7152 * gg + 0.0722 * b > 150;
}

export function roundRect(g: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + rr, y);
  g.lineTo(x + w - rr, y);
  g.arcTo(x + w, y, x + w, y + rr, rr);
  g.lineTo(x + w, y + h - rr);
  g.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  g.lineTo(x + rr, y + h);
  g.arcTo(x, y + h, x, y + h - rr, rr);
  g.lineTo(x, y + rr);
  g.arcTo(x, y, x + rr, y, rr);
  g.closePath();
}
