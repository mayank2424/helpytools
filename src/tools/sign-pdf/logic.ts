/** Signature placement maths. Pure logic. */

/** Default size for a new placement: about a third of the page wide, kept within the page. */
export function defaultPlacement(pageW: number, pageH: number, sigW: number, sigH: number): { x: number; y: number; w: number; h: number } {
  const w = Math.min(pageW * 0.32, 220);
  const h = (w * sigH) / Math.max(1, sigW);
  return { x: (pageW - w) / 2, y: Math.min(pageH - h, pageH * 0.7), w, h };
}

/** Stage box (top-left origin) to drawing rectangle (bottom-left origin). */
export function toBottomLeft(pageH: number, b: { x: number; y: number; w: number; h: number }): { x: number; y: number; w: number; h: number } {
  return { x: b.x, y: pageH - b.y - b.h, w: b.w, h: b.h };
}

export function formatDate(d: Date, style: 'iso' | 'us' | 'eu' | 'long'): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  if (style === 'us') return `${p(d.getMonth() + 1)}/${p(d.getDate())}/${d.getFullYear()}`;
  if (style === 'eu') return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
  if (style === 'long') return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Bounding box of drawn points with padding, clamped to the canvas. */
export function inkBounds(points: { x: number; y: number }[], pad: number, maxW: number, maxH: number): { x: number; y: number; w: number; h: number } | null {
  if (!points.length) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of points) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  x0 = Math.max(0, Math.floor(x0 - pad)); y0 = Math.max(0, Math.floor(y0 - pad));
  x1 = Math.min(maxW, Math.ceil(x1 + pad)); y1 = Math.min(maxH, Math.ceil(y1 + pad));
  return { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
}
