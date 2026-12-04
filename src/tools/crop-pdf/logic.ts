/** Crop margins to rectangles. Pure logic. Margins are in visual points: top, right, bottom, left. */
export interface Margins { top: number; right: number; bottom: number; left: number }

/** Visual crop rectangle (origin bottom-left), or an error when nothing would be left. */
export function cropRect(W: number, H: number, m: Margins): { x: number; y: number; width: number; height: number } | null {
  const width = W - m.left - m.right, height = H - m.top - m.bottom;
  if ([m.top, m.right, m.bottom, m.left].some((v) => !(v >= 0)) || width < 18 || height < 18) return null;
  return { x: m.left, y: m.bottom, width, height };
}

/** Margins from a frame drawn on the preview (top-left origin box). */
export function marginsFromBox(W: number, H: number, b: { x: number; y: number; w: number; h: number }): Margins {
  const r = (v: number) => Math.max(0, Math.round(v * 100) / 100);
  return { top: r(b.y), left: r(b.x), right: r(W - b.x - b.w), bottom: r(H - b.y - b.h) };
}
