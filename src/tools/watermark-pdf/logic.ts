/** Watermark placement. Pure logic. Angles are counter-clockwise degrees, as the reader sees the page. */

/** Origin (bottom-left of the item) so that an item w by h rotated by angle has its centre at (cx, cy). */
export function centredOrigin(cx: number, cy: number, w: number, h: number, angle: number): [number, number] {
  const t = (angle * Math.PI) / 180;
  const c = Math.cos(t), s = Math.sin(t);
  const hx = w / 2, hy = h / 2;
  return [cx - (hx * c - hy * s), cy - (hx * s + hy * c)];
}

/** Centres for a tiled pattern covering a W by H page, rows offset by half a step. */
export function tileCentres(W: number, H: number, stepX: number, stepY: number): [number, number][] {
  const out: [number, number][] = [];
  const sx = Math.max(20, stepX), sy = Math.max(20, stepY);
  let row = 0;
  for (let y = sy / 2; y < H + sy / 2; y += sy, row++) {
    const off = row % 2 ? sx / 2 : 0;
    for (let x = -sx / 2 + off; x < W + sx; x += sx) out.push([Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
  }
  return out;
}
