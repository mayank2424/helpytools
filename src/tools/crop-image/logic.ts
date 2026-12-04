/** Crop box maths in image pixels. Pure. */
export interface Box { x: number; y: number; w: number; h: number }
export type Handle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

export const ASPECTS = [
  { id: 'free', label: 'Free', ratio: null as number | null },
  { id: 'original', label: 'Original', ratio: null as number | null },
  { id: '1:1', label: '1:1 square', ratio: 1 },
  { id: '4:5', label: '4:5 portrait', ratio: 4 / 5 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '3:2', label: '3:2', ratio: 3 / 2 },
  { id: '2:3', label: '2:3', ratio: 2 / 3 },
  { id: '16:9', label: '16:9 wide', ratio: 16 / 9 },
  { id: '9:16', label: '9:16 tall', ratio: 9 / 16 },
  { id: 'ig-square', label: 'Instagram post, 1080 × 1080', ratio: 1, size: [1080, 1080] },
  { id: 'ig-portrait', label: 'Instagram portrait, 1080 × 1350', ratio: 4 / 5, size: [1080, 1350] },
  { id: 'story', label: 'Story or Reel, 1080 × 1920', ratio: 9 / 16, size: [1080, 1920] },
  { id: 'og', label: 'Link preview, 1200 × 630', ratio: 1200 / 630, size: [1200, 630] },
  { id: 'x-post', label: 'X post, 1600 × 900', ratio: 16 / 9, size: [1600, 900] },
  { id: 'yt', label: 'YouTube thumbnail, 1280 × 720', ratio: 16 / 9, size: [1280, 720] },
] as { id: string; label: string; ratio: number | null; size?: [number, number] }[];

export const round = (b: Box): Box => ({ x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h) });

/** Largest box of ratio r centred in W x H, scaled by `scale` (0 to 1). Free ratio uses the whole image. */
export function initialBox(W: number, H: number, r: number | null, scale = 1): Box {
  let w = W, h = H;
  if (r) { if (W / H > r) { h = H; w = H * r; } else { w = W; h = W / r; } }
  w *= scale; h *= scale;
  return { x: (W - w) / 2, y: (H - h) / 2, w, h };
}

export function moveBox(b: Box, dx: number, dy: number, W: number, H: number): Box {
  return { ...b, x: Math.max(0, Math.min(W - b.w, b.x + dx)), y: Math.max(0, Math.min(H - b.h, b.y + dy)) };
}

/** Resize from a handle to pointer position p, keeping the opposite side fixed and the ratio (if any). */
export function dragHandle(b: Box, handle: Handle, p: { x: number; y: number }, r: number | null, W: number, H: number, min = 8): Box {
  const px = Math.max(0, Math.min(W, p.x)), py = Math.max(0, Math.min(H, p.y));
  const left = b.x, top = b.y, right = b.x + b.w, bottom = b.y + b.h;
  const hasE = handle.includes('e'), hasW = handle.includes('w'), hasN = handle.includes('n'), hasS = handle.includes('s');
  if (!r) {
    let x0 = left, x1 = right, y0 = top, y1 = bottom;
    if (hasE) x1 = Math.max(x0 + min, px);
    if (hasW) x0 = Math.min(x1 - min, px);
    if (hasS) y1 = Math.max(y0 + min, py);
    if (hasN) y0 = Math.min(y1 - min, py);
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  if ((hasE || hasW) && (hasN || hasS)) {
    const ax = hasE ? left : right, ay = hasS ? top : bottom;
    let w = Math.max(min, hasE ? px - ax : ax - px);
    let h = Math.max(min, hasS ? py - ay : ay - py);
    if (w / h > r) h = w / r; else w = h * r;
    const maxW = hasE ? W - ax : ax, maxH = hasS ? H - ay : ay;
    if (w > maxW) { w = maxW; h = w / r; }
    if (h > maxH) { h = maxH; w = h * r; }
    return { x: hasE ? ax : ax - w, y: hasS ? ay : ay - h, w, h };
  }
  if (hasE || hasW) {
    const ax = hasE ? left : right, cy = top + b.h / 2;
    let w = Math.max(min, hasE ? px - ax : ax - px);
    const maxW = hasE ? W - ax : ax, maxH = 2 * Math.min(cy, H - cy);
    w = Math.min(w, maxW, maxH * r);
    const h = w / r;
    return { x: hasE ? ax : ax - w, y: cy - h / 2, w, h };
  }
  const ay = hasS ? top : bottom, cx = left + b.w / 2;
  let h = Math.max(min, hasS ? py - ay : ay - py);
  const maxH = hasS ? H - ay : ay, maxW = 2 * Math.min(cx, W - cx);
  h = Math.min(h, maxH, maxW / r);
  const w = h * r;
  return { x: cx - w / 2, y: hasS ? ay : ay - h, w, h };
}

/** Change the ratio of an existing box: same centre, as large as fits inside both the old box area and the image. */
export function withRatio(b: Box, r: number | null, W: number, H: number): Box {
  if (!r) return b;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  let w = b.w, h = w / r;
  if (h > b.h) { h = b.h; w = h * r; }
  const maxW = 2 * Math.min(cx, W - cx), maxH = 2 * Math.min(cy, H - cy);
  if (w > maxW) { w = maxW; h = w / r; }
  if (h > maxH) { h = maxH; w = h * r; }
  if (w < 8 || h < 8) return initialBox(W, H, r, 0.8);
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

/** Fractions of the image, for applying one crop to images of other sizes. */
export const toFractions = (b: Box, W: number, H: number) => ({ fx: b.x / W, fy: b.y / H, fw: b.w / W, fh: b.h / H });
