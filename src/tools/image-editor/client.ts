/**
 * Page-side export for the editor and the tools built on it (add text, blur, framer use parts of it).
 * Renders full size in a worker; if the browser has no OffscreenCanvas in workers, renders on the page
 * in strips, yielding between them so the page keeps responding.
 */
import { runJob, isAbort } from '../../kit/job';
import { renderEdit } from './render';
import { outputSize, MIME, type EditState, type Size, type OutKind } from './logic';
import type { ExportIn, ExportOut } from './export.worker';

export type { OutKind };
export { MIME };
export const EXT: Record<OutKind, string> = { jpeg: 'jpg', png: 'png', webp: 'webp' };
/** Biggest output we try to draw, in pixels (browsers refuse canvases much larger than this). */
export const MAX_PIXELS = 64_000_000;

const worker = () => new Worker(new URL('./export.worker.ts', import.meta.url), { type: 'module' });

export async function exportEdit(full: ImageBitmap, fullSize: Size, state: EditState, format: OutKind, quality: number,
  opts: { signal?: AbortSignal; onProgress?: (p: number, l?: string) => void } = {}): Promise<ExportOut> {
  const out = outputSize(state, fullSize);
  if (out.w * out.h > MAX_PIXELS) throw new Error(`That output is ${out.w} × ${out.h}, too large to draw in a browser. Resize it below ${MAX_PIXELS / 1_000_000} million pixels.`);
  try {
    const copy = await createImageBitmap(full);
    const input: ExportIn = { bitmap: copy, full: fullSize, state, out, format, quality };
    return await runJob<ExportOut>(worker, input, { ...opts, transfer: [copy] });
  } catch (e) {
    if (isAbort(e)) throw e;
    if (!(e instanceof Error) || e.message !== 'NO_OFFSCREEN') throw new Error(`The export failed${e instanceof Error && e.message ? ` (${e.message})` : ''}. Try a smaller size.`);
  }
  // Page fallback, in strips.
  const c = document.createElement('canvas');
  c.width = out.w; c.height = out.h;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) throw new Error('This browser could not make a canvas that large. Try a smaller size.');
  await renderEdit(g, full, fullSize, state, {
    background: format === 'jpeg' ? '#ffffff' : null, strip: 256,
    onStrip: async (p) => { opts.onProgress?.(p * 0.7, 'Applying edits'); if (opts.signal?.aborted) throw new DOMException('Cancelled', 'AbortError'); await new Promise((r) => setTimeout(r, 0)); },
  });
  opts.onProgress?.(0.8, 'Encoding');
  let blob = await new Promise<Blob | null>((r) => c.toBlob(r, MIME[format], quality / 100));
  if (!blob || blob.type !== MIME[format]) {
    const { encodeCanvas } = await import('../convert-image/client');
    blob = await encodeCanvas(c, format, quality);
  }
  return { bytes: await blob.arrayBuffer(), mime: MIME[format], width: out.w, height: out.h };
}

/** Pick an output format for a source: keep JPG, PNG and WebP, otherwise PNG if it can be transparent, else JPG. */
export function defaultFormat(file: { name: string; type?: string }): OutKind {
  const n = file.name.toLowerCase();
  if (/\.(jpe?g|heic|heif)$/.test(n)) return 'jpeg';
  if (/\.webp$/.test(n)) return 'webp';
  if (/\.(png|gif|svg|ico|tiff?|avif|jxl|bmp)$/.test(n)) return 'png';
  return 'jpeg';
}
