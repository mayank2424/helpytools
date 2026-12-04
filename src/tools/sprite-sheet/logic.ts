/** Sprite sheet packing, CSS and JSON output, and splitting a sheet into frames. Pure, unit tested. */

export interface Size { w: number; h: number }
export interface Frame { name: string; x: number; y: number; w: number; h: number }
export interface Layout { width: number; height: number; frames: Frame[] }

/** Default column count: as square as possible. */
export const autoColumns = (n: number) => Math.max(1, Math.ceil(Math.sqrt(n)));

/**
 * Grid: every cell is as big as the largest image; images sit in the top left of their cell. `padding` pixels go
 * between cells and around the edge.
 */
export function gridLayout(items: (Size & { name: string })[], columns: number, padding: number): Layout {
  const n = items.length;
  const cols = Math.max(1, Math.min(n || 1, Math.round(columns)));
  const rows = Math.max(1, Math.ceil(n / cols));
  const cw = Math.max(1, ...items.map((i) => i.w));
  const ch = Math.max(1, ...items.map((i) => i.h));
  const p = Math.max(0, Math.round(padding));
  const frames = items.map((it, i) => ({ name: it.name, x: p + (i % cols) * (cw + p), y: p + Math.floor(i / cols) * (ch + p), w: it.w, h: it.h }));
  return { width: cols * cw + (cols + 1) * p, height: rows * ch + (rows + 1) * p, frames };
}

/**
 * Packed: shelf packing. Images are sorted tallest first and placed left to right in rows no wider than a target
 * width (the square root of the total area, or the widest image). Frames come back in the original order.
 */
export function packLayout(items: (Size & { name: string })[], padding: number): Layout {
  const p = Math.max(0, Math.round(padding));
  if (!items.length) return { width: 0, height: 0, frames: [] };
  const area = items.reduce((n, i) => n + (i.w + p) * (i.h + p), 0);
  const widest = Math.max(...items.map((i) => i.w));
  const limit = Math.max(widest + 2 * p, Math.ceil(Math.sqrt(area)) + p);
  const order = items.map((it, i) => ({ it, i })).sort((a, b) => b.it.h - a.it.h || b.it.w - a.it.w || a.i - b.i);
  const frames: Frame[] = new Array(items.length);
  let x = p;
  let y = p;
  let rowH = 0;
  let width = 0;
  for (const { it, i } of order) {
    if (x > p && x + it.w + p > limit) { x = p; y += rowH + p; rowH = 0; }
    frames[i] = { name: it.name, x, y, w: it.w, h: it.h };
    x += it.w + p;
    rowH = Math.max(rowH, it.h);
    width = Math.max(width, x);
  }
  return { width, height: y + rowH + p, frames };
}

/** A CSS class name from a file name: "Walk 01.png" becomes "walk-01". Duplicates get -2, -3. */
export function classNames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((n) => {
    let base = n.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'frame';
    if (/^[0-9-]/.test(base)) base = `f${base}`;
    const k = (seen.get(base) || 0) + 1;
    seen.set(base, k);
    return k === 1 ? base : `${base}-${k}`;
  });
}

/** Stylesheet: one shared class with the image, one class per frame with its size and position. */
export function spriteCss(layout: Layout, image: string, prefix = 'sprite'): string {
  const cls = classNames(layout.frames.map((f) => f.name));
  const lines = [
    `.${prefix} {`,
    `  display: inline-block;`,
    `  background-image: url("${image}");`,
    `  background-repeat: no-repeat;`,
    `}`,
  ];
  layout.frames.forEach((f, i) => {
    lines.push(`.${prefix}-${cls[i]} { width: ${f.w}px; height: ${f.h}px; background-position: ${f.x ? `-${f.x}px` : '0'} ${f.y ? `-${f.y}px` : '0'}; }`);
  });
  return `${lines.join('\n')}\n`;
}

/** Frame map in the TexturePacker JSON hash layout: frames by name, plus the sheet size. */
export function spriteJson(layout: Layout, image: string): string {
  const frames: Record<string, unknown> = {};
  const seen = new Map<string, number>();
  for (const f of layout.frames) {
    const k = (seen.get(f.name) || 0) + 1;
    seen.set(f.name, k);
    frames[k === 1 ? f.name : `${f.name} (${k})`] = {
      frame: { x: f.x, y: f.y, w: f.w, h: f.h }, rotated: false, trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: f.w, h: f.h }, sourceSize: { w: f.w, h: f.h },
    };
  }
  return `${JSON.stringify({ frames, meta: { image, size: { w: layout.width, h: layout.height }, scale: '1' } }, null, 2)}\n`;
}

/**
 * Split a sheet into `cols` x `rows` frames. `margin` pixels are skipped around the edge and `gap` pixels between
 * frames. Frame sizes are whole pixels; any leftover pixels at the right and bottom are left out.
 */
export function splitRects(sheetW: number, sheetH: number, cols: number, rows: number, gap = 0, margin = 0): { w: number; h: number; rects: { x: number; y: number }[] } {
  const c = Math.max(1, Math.round(cols));
  const r = Math.max(1, Math.round(rows));
  const g = Math.max(0, Math.round(gap));
  const m = Math.max(0, Math.round(margin));
  const w = Math.floor((sheetW - 2 * m - (c - 1) * g) / c);
  const h = Math.floor((sheetH - 2 * m - (r - 1) * g) / r);
  if (w < 1 || h < 1) throw new Error('Those settings leave no room for frames. Use fewer columns or rows, or a smaller gap.');
  const rects: { x: number; y: number }[] = [];
  for (let y = 0; y < r; y++) for (let x = 0; x < c; x++) rects.push({ x: m + x * (w + g), y: m + y * (h + g) });
  return { w, h, rects };
}

/** True when every pixel of an RGBA buffer is fully transparent. */
export function isEmpty(rgba: Uint8ClampedArray): boolean {
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] !== 0) return false;
  return true;
}

/** "frame-01.png" style names, zero padded to the count. */
export function frameName(stem: string, i: number, count: number): string {
  return `${stem}-${String(i + 1).padStart(Math.max(2, String(count).length), '0')}.png`;
}
