/** Pure helpers for the QR and barcode reader. */

export interface Point { x: number; y: number }
export interface Found {
  text: string;
  format: string;
  position: { topLeft: Point; topRight: Point; bottomRight: Point; bottomLeft: Point };
}
export interface ReadOut { width: number; height: number; found: Found[] }

/** zxing format ids to names people know. */
const NAMES: Record<string, string> = {
  QRCode: 'QR code', MicroQRCode: 'Micro QR code', RMQRCode: 'rMQR code', DataMatrix: 'Data Matrix', Aztec: 'Aztec', PDF417: 'PDF417',
  MaxiCode: 'MaxiCode', EAN13: 'EAN-13', EAN8: 'EAN-8', UPCA: 'UPC-A', UPCE: 'UPC-E', Code128: 'Code 128', Code39: 'Code 39',
  Code93: 'Code 93', Codabar: 'Codabar', ITF: 'ITF', DataBar: 'GS1 DataBar', DataBarExp: 'GS1 DataBar Expanded', DataBarLtd: 'GS1 DataBar Limited',
  DXFilmEdge: 'DX film edge',
};
export const formatName = (f: string) => NAMES[f] || f;

/** Fit an image inside a maximum side length, keeping its shape. */
export function fit(w: number, h: number, max: number): { w: number; h: number; scale: number } {
  const s = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)), scale: s };
}

export const isWebAddress = (t: string) => /^https?:\/\/\S+$/i.test(t.trim());

/** Bounding box of a found code, in whole pixels. */
export function box(p: Found['position']): { x: number; y: number; w: number; h: number } {
  const xs = [p.topLeft.x, p.topRight.x, p.bottomRight.x, p.bottomLeft.x];
  const ys = [p.topLeft.y, p.topRight.y, p.bottomRight.y, p.bottomLeft.y];
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x: Math.round(x), y: Math.round(y), w: Math.round(Math.max(...xs) - x), h: Math.round(Math.max(...ys) - y) };
}

/** Drop duplicates (the same code found twice, common when scanning video). */
export function unique(found: Found[]): Found[] {
  const seen = new Set<string>();
  return found.filter((f) => { const k = `${f.format}\u0000${f.text}`; if (seen.has(k)) return false; seen.add(k); return true; });
}
