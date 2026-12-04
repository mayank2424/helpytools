/** Upscale tiling maths: split a picture into model-sized tiles with overlap and stitch the results. Pure, unit tested. */

/** Largest output the tool makes, in pixels: the area of 4096 x 4096 (16.8 megapixels). */
export const MAX_OUTPUT_PIXELS = 16_777_216;
/** Core tile size and the context added on each side. Tile input = TILE + 2 * OVERLAP = 160, a multiple of 8. */
export const TILE = 128;
export const OVERLAP = 16;

export interface Tile {
  /** Core area in the source picture. */
  x: number; y: number; w: number; h: number;
  /** Top-left of the model input (core minus overlap; may be outside the picture, edges are repeated). */
  sx: number; sy: number;
}

export function planTiles(width: number, height: number, tile = TILE, overlap = OVERLAP): Tile[] {
  const out: Tile[] = [];
  for (let y = 0; y < height; y += tile) {
    for (let x = 0; x < width; x += tile) {
      out.push({ x, y, w: Math.min(tile, width - x), h: Math.min(tile, height - y), sx: x - overlap, sy: y - overlap });
    }
  }
  return out;
}

/** The output size for a scale, or a plain sentence when it is over the limit. */
export function outputSize(width: number, height: number, scale: number, max = MAX_OUTPUT_PIXELS): { width: number; height: number; problem: string | null } {
  const w = width * scale, h = height * scale;
  const problem = w * h > max
    ? `At ${scale}x this picture would be ${w} by ${h} pixels (${(w * h / 1e6).toFixed(1)} megapixels). The limit is ${(max / 1e6).toFixed(1)} megapixels of output, so ${scale > 2 ? 'pick 2x or ' : ''}use a smaller picture.`
    : null;
  return { width: w, height: h, problem };
}

/**
 * Cut one model input from RGBA pixels: planar RGB floats from 0 to 1, `size` by `size`, with coordinates outside
 * the picture clamped to the nearest edge pixel.
 */
export function extractTile(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number, sx: number, sy: number, size: number): Float32Array {
  const plane = size * size;
  const out = new Float32Array(3 * plane);
  for (let ty = 0; ty < size; ty++) {
    const y = Math.min(height - 1, Math.max(0, sy + ty));
    for (let tx = 0; tx < size; tx++) {
      const x = Math.min(width - 1, Math.max(0, sx + tx));
      const i = (y * width + x) * 4;
      const o = ty * size + tx;
      out[o] = rgba[i] / 255;
      out[plane + o] = rgba[i + 1] / 255;
      out[2 * plane + o] = rgba[i + 2] / 255;
    }
  }
  return out;
}

/**
 * Copy the core of an upscaled tile (planar RGB floats, `outSize` square) into the RGBA output picture.
 * Alpha is set to 255; transparent pictures get their alpha from a separate resize.
 */
export function placeTile(dst: Uint8ClampedArray, dstWidth: number, tileOut: Float32Array, outSize: number, t: Tile, scale: number, overlap = OVERLAP) {
  const plane = outSize * outSize;
  const off = overlap * scale;
  for (let y = 0; y < t.h * scale; y++) {
    for (let x = 0; x < t.w * scale; x++) {
      const s = (off + y) * outSize + off + x;
      const d = ((t.y * scale + y) * dstWidth + t.x * scale + x) * 4;
      dst[d] = Math.round(tileOut[s] * 255);
      dst[d + 1] = Math.round(tileOut[plane + s] * 255);
      dst[d + 2] = Math.round(tileOut[2 * plane + s] * 255);
      dst[d + 3] = 255;
    }
  }
}

/** True when any pixel is not fully opaque. */
export function hasAlpha(rgba: Uint8ClampedArray | Uint8Array): boolean {
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] !== 255) return true;
  return false;
}
