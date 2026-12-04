/** Size and box maths shared by the image tools. Pure. */

export type ResizeSpec =
  | { mode: 'exact'; width?: number; height?: number; keepRatio: boolean }
  | { mode: 'percent'; percent: number }
  | { mode: 'long'; long: number }
  | { mode: 'cover'; width: number; height: number }
  | { mode: 'contain'; width: number; height: number };

/**
 * Target size for a resize. `exact` with keepRatio and one side missing scales the other side;
 * with both sides and keepRatio it fits inside the box. `noEnlarge` never makes an image bigger.
 */
export function targetSize(w: number, h: number, spec: ResizeSpec, noEnlarge = false): { width: number; height: number } {
  let W = w, H = h;
  switch (spec.mode) {
    case 'percent': W = (w * spec.percent) / 100; H = (h * spec.percent) / 100; break;
    case 'long': { const s = spec.long / Math.max(w, h); W = w * s; H = h * s; break; }
    case 'cover': case 'contain': W = spec.width; H = spec.height; break;
    case 'exact': {
      const sw = spec.width && spec.width > 0 ? spec.width : 0;
      const sh = spec.height && spec.height > 0 ? spec.height : 0;
      if (!sw && !sh) break;
      if (!spec.keepRatio) { W = sw || w; H = sh || h; break; }
      if (sw && sh) { const s = Math.min(sw / w, sh / h); W = w * s; H = h * s; }
      else if (sw) { W = sw; H = (h * sw) / w; }
      else { H = sh; W = (w * sh) / h; }
      break;
    }
  }
  if (spec.mode === 'contain') { const s = Math.min(spec.width / w, spec.height / h); W = w * s; H = h * s; }
  if (noEnlarge && (W > w || H > h) && spec.mode !== 'cover') { const s = Math.min(w / W, h / H); W *= s; H *= s; }
  return { width: Math.max(1, Math.round(W)), height: Math.max(1, Math.round(H)) };
}

/** Largest centred box with aspect ratio `r` (width / height) inside w x h. */
export function centeredRatioBox(w: number, h: number, r: number): { x: number; y: number; width: number; height: number } {
  let bw = w, bh = w / r;
  if (bh > h) { bh = h; bw = h * r; }
  bw = Math.round(bw); bh = Math.round(bh);
  return { x: Math.round((w - bw) / 2), y: Math.round((h - bh) / 2), width: bw, height: bh };
}

/** Source crop (in pixels) so that an image of w x h covers a W x H target, centred. */
export function coverCrop(w: number, h: number, W: number, H: number) {
  return centeredRatioBox(w, h, W / H);
}

/** Size of the image after rotating by `deg` degrees (bounding box). */
export function rotatedSize(w: number, h: number, deg: number): { width: number; height: number } {
  const n = ((deg % 360) + 360) % 360;
  if (n % 180 === 0) return { width: w, height: h };
  if (n % 90 === 0) return { width: h, height: w };
  const r = (n * Math.PI) / 180;
  const c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r));
  return { width: Math.round(w * c + h * s), height: Math.round(w * s + h * c) };
}

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
