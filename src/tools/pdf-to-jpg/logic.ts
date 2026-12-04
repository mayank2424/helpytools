/** Render scale for a page at a DPI, capped to what every browser can draw. Pure logic. */
export const MAX_PIXELS = 16_000_000;
export const MAX_SIDE = 8192;

export function renderScale(widthPt: number, heightPt: number, dpi: number): { scale: number; width: number; height: number; capped: boolean } {
  let scale = dpi / 72;
  let w = widthPt * scale, h = heightPt * scale;
  let capped = false;
  const areaCap = Math.sqrt(MAX_PIXELS / (w * h));
  const sideCap = MAX_SIDE / Math.max(w, h);
  const k = Math.min(1, areaCap, sideCap);
  if (k < 1) { scale *= k; capped = true; }
  w = Math.floor(widthPt * scale); h = Math.floor(heightPt * scale);
  return { scale, width: w, height: h, capped };
}

export function imageName(base: string, page: number, total: number, ext: string): string {
  const pad = String(total).length;
  return `${base}-p${String(page).padStart(pad, '0')}.${ext}`;
}
