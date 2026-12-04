/** Collage layout maths: templates as fractions of the canvas, gaps in pixels, and cover framing. Pure, unit tested. */

/** A cell as fractions (0 to 1) of the collage. */
export interface Cell { x: number; y: number; w: number; h: number }
/** A cell in output pixels. */
export interface Box { x: number; y: number; w: number; h: number }

export type TemplateId = 'grid' | 'big-side' | 'big-bottom' | 'row' | 'column';

export const MIN_IMAGES = 2;
export const MAX_IMAGES = 9;

/** Columns and rows of the auto grid: 4 is 2x2, 6 is 3x2, 9 is 3x3. */
export function gridShape(n: number): { cols: number; rows: number } {
  const cols = Math.max(1, Math.ceil(Math.sqrt(n)));
  return { cols, rows: Math.max(1, Math.ceil(n / cols)) };
}

export function templateLabel(id: TemplateId, n: number): string {
  if (id === 'grid') { const g = gridShape(n); return `Grid ${g.cols}x${g.rows}`; }
  if (id === 'big-side') return `1 + ${n - 1} side`;
  if (id === 'big-bottom') return `1 + ${n - 1} below`;
  return id === 'row' ? 'Row strip' : 'Column strip';
}

/** Templates that make sense for n images. */
export function templatesFor(n: number): TemplateId[] {
  const out: TemplateId[] = ['grid'];
  if (n >= 3 && n <= 5) out.push('big-side', 'big-bottom');
  out.push('row', 'column');
  return out;
}

/** The cells of a template for n images, in reading order. A short last grid row stretches to the full width. */
export function templateCells(id: TemplateId, n: number): Cell[] {
  n = Math.max(1, Math.round(n));
  if (id === 'row') return Array.from({ length: n }, (_, i) => ({ x: i / n, y: 0, w: 1 / n, h: 1 }));
  if (id === 'column') return Array.from({ length: n }, (_, i) => ({ x: 0, y: i / n, w: 1, h: 1 / n }));
  if (id === 'big-side' && n >= 2) {
    const big = n === 2 ? 1 / 2 : 2 / 3;
    const k = n - 1;
    return [{ x: 0, y: 0, w: big, h: 1 }, ...Array.from({ length: k }, (_, i) => ({ x: big, y: i / k, w: 1 - big, h: 1 / k }))];
  }
  if (id === 'big-bottom' && n >= 2) {
    const big = n === 2 ? 1 / 2 : 2 / 3;
    const k = n - 1;
    return [{ x: 0, y: 0, w: 1, h: big }, ...Array.from({ length: k }, (_, i) => ({ x: i / k, y: big, w: 1 / k, h: 1 - big }))];
  }
  const { cols, rows } = gridShape(n);
  const cells: Cell[] = [];
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols);
    const inRow = r === rows - 1 ? n - r * cols : cols;
    const c = i - r * cols;
    cells.push({ x: c / inRow, y: r / rows, w: 1 / inRow, h: 1 / rows });
  }
  return cells;
}

/**
 * Cells in pixels with `gap` pixels between cells and around the edge. Edges are rounded so neighbouring cells
 * share exact gaps and nothing overlaps.
 */
export function cellBoxes(cells: Cell[], W: number, H: number, gap: number): Box[] {
  const g = Math.max(0, gap);
  return cells.map((c) => {
    const x0 = Math.round(g + c.x * (W - g));
    const x1 = Math.round((c.x + c.w) * (W - g));
    const y0 = Math.round(g + c.y * (H - g));
    const y1 = Math.round((c.y + c.h) * (H - g));
    return { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
  });
}

/** Index of the box under a point, or -1. */
export function boxAt(boxes: Box[], x: number, y: number): number {
  return boxes.findIndex((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
}

/**
 * The part of the source image shown in a cell when it covers the cell. zoom >= 1 shows less; pan -1 to 1 moves the
 * window from one edge of the image to the other (0 is centred).
 */
export function coverCrop(imgW: number, imgH: number, cellW: number, cellH: number, zoom = 1, panX = 0, panY = 0): { sx: number; sy: number; sw: number; sh: number; scale: number } {
  const z = Math.max(1, zoom);
  const scale = Math.max(cellW / imgW, cellH / imgH) * z;
  const sw = Math.min(imgW, cellW / scale);
  const sh = Math.min(imgH, cellH / scale);
  const px = Math.max(-1, Math.min(1, panX));
  const py = Math.max(-1, Math.min(1, panY));
  return { sx: ((imgW - sw) * (px + 1)) / 2, sy: ((imgH - sh) * (py + 1)) / 2, sw, sh, scale };
}

/**
 * New pan after dragging by `delta` output pixels. Dragging right moves the picture right, which shows more of its
 * left side, so the pan goes down.
 */
export function nudgePan(pan: number, delta: number, imgLen: number, visibleLen: number, scale: number): number {
  const room = imgLen - visibleLen;
  if (room <= 0.5) return 0;
  return Math.max(-1, Math.min(1, pan - (2 * (delta / scale)) / room));
}

export interface SizePreset { value: string; label: string; w: number; h: number }

export const SIZE_PRESETS: SizePreset[] = [
  { value: 'square', label: 'Square 1080x1080', w: 1080, h: 1080 },
  { value: 'portrait', label: 'Portrait 4:5, 1080x1350', w: 1080, h: 1350 },
  { value: 'story', label: 'Story 9:16, 1080x1920', w: 1080, h: 1920 },
  { value: 'landscape', label: 'Landscape 16:9, 1920x1080', w: 1920, h: 1080 },
  { value: 'photo', label: 'Photo 4:3, 1600x1200', w: 1600, h: 1200 },
  { value: 'banner', label: 'Banner 3:1, 1500x500', w: 1500, h: 500 },
];

/** Swap two entries (returns a new array). */
export function swapItems<T>(arr: T[], i: number, j: number): T[] {
  const out = [...arr];
  if (i < 0 || j < 0 || i >= out.length || j >= out.length) return out;
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
