/// <reference lib="webworker" />
/**
 * Full-size export off the main thread: draw the edit on an OffscreenCanvas, then encode. WebP falls back
 * to the shared jSquash encoder when the browser's canvas cannot write it (Safari).
 */
import { expose } from '../../kit/worker-side';
import { renderEdit } from './render';
import { MIME, type EditState, type Size, type OutKind } from './logic';

export interface ExportIn { bitmap: ImageBitmap; full: Size; state: EditState; out: Size; format: OutKind; quality: number }
export interface ExportOut { bytes: ArrayBuffer; mime: string; width: number; height: number }


expose<ExportIn, ExportOut>(async (inp, progress) => {
  if (typeof OffscreenCanvas === 'undefined') throw new Error('NO_OFFSCREEN');
  const c = new OffscreenCanvas(inp.out.w, inp.out.h);
  const g = c.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D | null;
  if (!g) throw new Error('NO_OFFSCREEN');
  progress(0.02, 'Drawing');
  await renderEdit(g, inp.bitmap, inp.full, inp.state, {
    background: inp.format === 'jpeg' ? '#ffffff' : null,
    onStrip: (p) => progress(0.05 + p * 0.6, 'Applying edits'),
  });
  inp.bitmap.close();
  progress(0.7, 'Encoding');
  const mime = MIME[inp.format];
  let blob: Blob | null = null;
  try { blob = await c.convertToBlob({ type: mime, quality: inp.quality / 100 }); } catch { blob = null; }
  if (blob && blob.type === mime) return { bytes: await blob.arrayBuffer(), mime, width: c.width, height: c.height };
  const { encodeImage } = await import('../convert-image/codec');
  const d = g.getImageData(0, 0, c.width, c.height);
  const enc = await encodeImage({ data: d.data, width: d.width, height: d.height }, inp.format, { quality: inp.quality });
  const bytes = enc.byteOffset === 0 && enc.byteLength === enc.buffer.byteLength ? enc.buffer as ArrayBuffer : enc.slice().buffer as ArrayBuffer;
  return { bytes, mime, width: c.width, height: c.height };
}, (r) => [r.bytes]);
