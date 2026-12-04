/**
 * MuPDF side of grayscale-pdf (worker, and Node for tests).
 *
 * Vector mode replays every page through a device that turns each colour into grey on its way to a new PDF, so
 * text stays text and drawings stay sharp. Images are converted pixel by pixel. Smooth shadings (gradients) cannot
 * be recoloured in place, so each one becomes a grey image at 144 dpi. Any page MuPDF cannot replay is rasterised.
 * Raster mode renders each page to a grey image at the chosen dpi.
 */
import { openMupdf } from '../merge-pdf/shared/mupdf-worker';
import { toGray, transformRect, intersect, isEmpty, pixelBox, type CsKind, type Rect, type Matrix } from './logic';

type Mupdf = typeof import('mupdf');
type Device = InstanceType<Mupdf['Device']>;
type ColorSpace = InstanceType<Mupdf['ColorSpace']>;
type Image = InstanceType<Mupdf['Image']>;

export interface GrayResult { bytes: Uint8Array; pages: number; rasterised: number; shadings: number }

const SHADE_SCALE = 2;

function kindOf(cs: ColorSpace | null | undefined): CsKind {
  if (!cs) return 'other';
  switch (cs.getType()) {
    case 'Gray': return 'gray';
    case 'RGB': case 'BGR': return 'rgb';
    case 'CMYK': return 'cmyk';
    case 'Lab': return 'lab';
    case 'Separation': return 'tint';
    default: return cs.getNumberOfComponents() === 1 ? 'gray' : cs.getNumberOfComponents() === 3 ? 'rgb' : cs.getNumberOfComponents() === 4 ? 'cmyk' : 'tint';
  }
}

/** A device that forwards everything to `out` with colours, images and shadings turned grey. */
function grayDevice(m: Mupdf, out: Device, page: Rect, stats: { shadings: number }): Device {
  const G = m.ColorSpace.DeviceGray;
  const g = (cs: ColorSpace | null, c: number[]): [number] => [toGray(kindOf(cs), c)];
  const grayImage = (im: Image): Image => {
    if (im.getImageMask()) return im;
    const cs = im.getColorSpace();
    if (cs && cs.isGray()) return im;
    const pix = im.toPixmap();
    const grey = pix.convertToColorSpace(G, true);
    const mask = im.getMask();
    return mask ? new m.Image(grey, mask) : new m.Image(grey);
  };
  return new m.Device({
    fillPath: (p, e, ctm, cs, c, a) => out.fillPath(p, e, ctm, G, g(cs, c), a),
    strokePath: (p, s, ctm, cs, c, a) => out.strokePath(p, s, ctm, G, g(cs, c), a),
    clipPath: (p, e, ctm) => out.clipPath(p, e, ctm),
    clipStrokePath: (p, s, ctm) => out.clipStrokePath(p, s, ctm),
    fillText: (t, ctm, cs, c, a) => out.fillText(t, ctm, G, g(cs, c), a),
    strokeText: (t, s, ctm, cs, c, a) => out.strokeText(t, s, ctm, G, g(cs, c), a),
    clipText: (t, ctm) => out.clipText(t, ctm),
    clipStrokeText: (t, s, ctm) => out.clipStrokeText(t, s, ctm),
    ignoreText: (t, ctm) => out.ignoreText(t, ctm),
    fillShade: (shade, ctm, alpha) => {
      const area = intersect(transformRect(shade.getBounds() as Rect, ctm as Matrix), page);
      if (isEmpty(area)) return;
      const pb = pixelBox(area, SHADE_SCALE);
      const pix = new m.Pixmap(G, pb, true);
      pix.clear(0);
      const draw = new m.DrawDevice(m.Matrix.scale(SHADE_SCALE, SHADE_SCALE), pix);
      draw.fillShade(shade, ctm, 1);
      draw.close();
      const s = SHADE_SCALE;
      out.fillImage(new m.Image(pix), [(pb[2] - pb[0]) / s, 0, 0, (pb[3] - pb[1]) / s, pb[0] / s, pb[1] / s], alpha);
      stats.shadings++;
    },
    fillImage: (im, ctm, a) => out.fillImage(grayImage(im), ctm, a),
    fillImageMask: (im, ctm, cs, c, a) => out.fillImageMask(im, ctm, G, g(cs, c), a),
    clipImageMask: (im, ctm) => out.clipImageMask(im, ctm),
    popClip: () => out.popClip(),
    beginMask: (r, lum, cs, c) => (cs ? out.beginMask(r, lum, G, g(cs, c)) : out.beginMask(r, lum, cs, c as unknown as [number])),
    endMask: () => out.endMask(),
    beginGroup: (r, cs, iso, ko, bm, a) => out.beginGroup(r, cs ? G : cs, iso, ko, bm, a),
    endGroup: () => out.endGroup(),
    beginTile: (area, view, xs, ys, ctm, id, docId) => out.beginTile(area, view, xs, ys, ctm, id, docId),
    endTile: () => out.endTile(),
    beginLayer: (n) => out.beginLayer(n),
    endLayer: () => out.endLayer(),
  });
}

export function grayscale(m: Mupdf, bytes: Uint8Array, name: string, o: { mode: 'vector' | 'raster'; dpi: number }, progress?: (p: number, label: string) => void): GrayResult {
  const src = openMupdf(m, bytes, name);
  const buf = new m.Buffer();
  const writer = new m.DocumentWriter(buf, 'pdf', 'compress');
  const n = src.countPages();
  let rasterised = 0;
  const stats = { shadings: 0 };
  const raster = (page: ReturnType<typeof src.loadPage>, bounds: Rect, dev: Device) => {
    const s = o.dpi / 72;
    const pix = page.toPixmap(m.Matrix.scale(s, s), m.ColorSpace.DeviceGray, false, true);
    const img = new m.Image(pix.asJPEG(85, false));
    dev.fillImage(img, [bounds[2] - bounds[0], 0, 0, bounds[3] - bounds[1], bounds[0], bounds[1]], 1);
  };
  try {
    for (let i = 0; i < n; i++) {
      progress?.(i / n, `Page ${i + 1} of ${n}`);
      const page = src.loadPage(i);
      const bounds = page.getBounds() as Rect;
      let list: InstanceType<Mupdf['DisplayList']> | null = null;
      if (o.mode === 'vector') {
        list = new m.DisplayList(bounds);
        const rec = new m.DisplayListDevice(list);
        try {
          const proxy = grayDevice(m, rec, bounds, stats);
          page.run(proxy, m.Matrix.identity);
          proxy.close();
          rec.close();
        } catch {
          list = null;
        }
      }
      const dev = writer.beginPage(bounds);
      if (list) list.run(dev, m.Matrix.identity);
      else { raster(page, bounds, dev); if (o.mode === 'vector') rasterised++; }
      writer.endPage();
    }
    writer.close();
  } catch (e) {
    throw new Error(`${name} could not be converted to grayscale${e instanceof Error && e.message ? ` (${e.message})` : ''}.`);
  }
  // Tidy the new file: shared copies merged, fonts subset, links and document info carried over.
  const out = new m.PDFDocument(buf.asUint8Array().slice());
  try {
    for (const key of ['info:Title', 'info:Author', 'info:Subject', 'info:Keywords']) {
      const v = src.getMetaData(key);
      if (v) out.setMetaData(key, v);
    }
    out.setMetaData('info:Producer', 'helpytools.site (MuPDF)');
    for (let i = 0; i < n; i++) {
      try {
        const dst = out.loadPage(i);
        for (const l of src.loadPage(i).getLinks()) dst.createLink(l.getBounds(), l.getURI());
      } catch { /* a link that cannot be copied is skipped */ }
    }
    try { out.subsetFonts(); } catch { /* keep full fonts */ }
    const bytesOut = out.saveToBuffer('garbage=4,compress,objstms').asUint8Array().slice();
    progress?.(1, 'Done');
    return { bytes: bytesOut, pages: n, rasterised: o.mode === 'raster' ? n : rasterised, shadings: stats.shadings };
  } finally {
    out.destroy?.();
    src.destroy?.();
  }
}
