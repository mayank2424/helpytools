/// <reference lib="webworker" />
/**
 * Reads QR codes and barcodes with zxing-wasm. The wasm comes from HelpyTools's own /engines path, never a CDN.
 * A persistent worker (not runJob) so camera frames reuse one compiled module.
 */
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import { fit, type Found, type ReadOut } from './logic';

const WASM = new URL('/engines/zxing-wasm-3.1.8/zxing_reader.wasm', self.location.origin).href;
prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? WASM : prefix + path) } });

export type ReadIn = { id: number; file: Blob } | { id: number; pixels: ImageData };
const MAX_SIDE = 2400;

async function toPixels(file: Blob): Promise<ImageData> {
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file); } catch { throw new Error('NOT_IMAGE'); }
  const { w, h } = fit(bmp.width, bmp.height, MAX_SIDE);
  const canvas = new OffscreenCanvas(w, h);
  const c = canvas.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;
  c.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return c.getImageData(0, 0, w, h);
}

async function read(msg: ReadIn): Promise<ReadOut> {
  const img = 'pixels' in msg ? msg.pixels : await toPixels(msg.file);
  const res = await readBarcodes(img, { tryHarder: true, maxNumberOfSymbols: 8 });
  const found: Found[] = res.filter((r) => r.isValid).map((r) => ({ text: r.text, format: r.format, position: r.position }));
  return { width: img.width, height: img.height, found };
}

const scope = self as unknown as DedicatedWorkerGlobalScope;
scope.onmessage = async (ev: MessageEvent<ReadIn>) => {
  try {
    scope.postMessage({ id: ev.data.id, ok: true, result: await read(ev.data) });
  } catch (e) {
    scope.postMessage({ id: ev.data.id, ok: false, message: e instanceof Error ? e.message : String(e) });
  }
};
