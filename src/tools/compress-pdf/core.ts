/**
 * MuPDF side of compress-pdf (runs in the worker, and in Node for tests). Re-encodes embedded photos as JPEG at a
 * chosen quality, scales down images sharper than needed, then saves with unused objects removed and streams deflated.
 */
import { openMupdf } from '../merge-pdf/shared/mupdf-worker';
import { maxImagePx, targetDims, downscale, type Level } from './logic';

type Mupdf = typeof import('mupdf');
type Doc = InstanceType<Mupdf['PDFDocument']>;

export interface PassResult { bytes: Uint8Array; images: number; rewritten: number }

export const SAVE_OPTIONS = 'garbage=4,compress,compress-fonts,compress-images,objstms';

/** Longest page side in points across the document. */
function longestPageSide(doc: Doc): number {
  let best = 0;
  const n = doc.countPages();
  for (let i = 0; i < n; i++) {
    const b = doc.loadPage(i).getBounds();
    best = Math.max(best, Math.abs(b[2] - b[0]), Math.abs(b[3] - b[1]));
  }
  return best || 792;
}

const nameOf = (o: { isName(): boolean; asName(): string }) => (o.isName() ? o.asName() : '');

/** One compression pass at a fixed level. Opens a fresh copy each time, so passes never stack. */
export function compressPass(m: Mupdf, bytes: Uint8Array, name: string, level: Level): PassResult {
  const doc = openMupdf(m, bytes, name);
  try {
    const maxPx = maxImagePx(longestPageSide(doc), level.dpi);
    const count = doc.countObjects();
    // Images used as soft masks (transparency) stay lossless.
    const masks = new Set<number>();
    const refs: number[] = [];
    for (let i = 1; i < count; i++) {
      const ref = doc.newIndirect(i);
      if (!ref.isStream()) continue;
      const o = ref.resolve();
      if (nameOf(o.get('Subtype')) !== 'Image') continue;
      refs.push(i);
      const sm = o.get('SMask');
      if (sm.isIndirect()) masks.add(sm.asIndirect());
    }
    let rewritten = 0;
    for (const i of refs) {
      if (masks.has(i)) continue;
      const ref = doc.newIndirect(i);
      const o = ref.resolve();
      if (o.get('ImageMask').isBoolean() && o.get('ImageMask').asBoolean()) continue;
      if (o.get('Mask').isArray()) continue; // colour-key masks need exact colours
      const bpc = o.get('BitsPerComponent');
      if (bpc.isNumber() && bpc.asNumber() < 8) continue; // 1-bit scans and line art: JPEG would make them bigger and blurry
      const w = o.get('Width').asNumber(), hgt = o.get('Height').asNumber();
      if (!(w * hgt >= 4096)) continue;
      const oldLen = ref.readRawStream().getLength();
      let pix;
      try { pix = doc.loadImage(ref).toPixmap(); } catch { continue; }
      if (pix.getAlpha()) continue;
      let cs = pix.getColorSpace();
      if (!cs) continue;
      if (cs.isCMYK() || cs.isIndexed()) { pix = pix.convertToColorSpace(m.ColorSpace.DeviceRGB, false); cs = pix.getColorSpace()!; }
      if (!cs.isGray() && !cs.isRGB()) continue;
      const n = pix.getNumberOfComponents();
      const pw = pix.getWidth(), ph = pix.getHeight();
      const [nw, nh] = targetDims(pw, ph, maxPx);
      if (nw !== pw || nh !== ph) {
        const small = downscale(pix.getPixels(), pw, ph, n, pix.getStride(), nw, nh);
        pix = new m.Pixmap(cs.isGray() ? m.ColorSpace.DeviceGray : m.ColorSpace.DeviceRGB, [0, 0, nw, nh], false);
        pix.getPixels().set(small);
      }
      const jpg = pix.asJPEG(level.quality, false);
      // Keep the original when re-encoding would not save at least 5%.
      if (jpg.length >= oldLen * 0.95) continue;
      ref.writeRawStream(jpg);
      o.put('Filter', doc.newName('DCTDecode'));
      o.delete('DecodeParms');
      o.delete('Decode');
      o.delete('SMaskInData');
      o.put('Width', nw);
      o.put('Height', nh);
      o.put('BitsPerComponent', 8);
      o.put('ColorSpace', doc.newName(cs.isGray() ? 'DeviceGray' : 'DeviceRGB'));
      rewritten++;
    }
    const out = doc.saveToBuffer(SAVE_OPTIONS).asUint8Array().slice();
    return { bytes: out, images: refs.length - masks.size, rewritten };
  } finally {
    doc.destroy?.();
  }
}
