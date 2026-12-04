/**
 * pdf.js on the page side: loaded on demand, parsing runs in pdf.js's own worker (served from this origin),
 * page thumbnails render lazily when they scroll into view, one or two at a time, so 300 pages never freeze the page.
 */
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import { PdfError, msg, looksLikePdf } from './errors';

type PdfjsLib = typeof import('pdfjs-dist');
let lib: Promise<PdfjsLib> | null = null;

export function pdfjs(): Promise<PdfjsLib> {
  if (!lib) {
    lib = (async () => {
      const [m, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
      m.GlobalWorkerOptions.workerSrc = worker.default;
      return m;
    })();
    lib.catch(() => { lib = null; });
  }
  return lib;
}

export const PDFJS_DATA = {
  standardFontDataUrl: '/engines/pdfjs/standard_fonts/',
  cMapUrl: '/engines/pdfjs/cmaps/',
  cMapPacked: true,
  wasmUrl: '/engines/pdfjs/wasm/',
};

/** Open a PDF with pdf.js. Throws PdfError with a plain message for locked or broken files. */
export async function openPdf(data: Blob | Uint8Array, name: string, password?: string): Promise<PDFDocumentProxy> {
  const bytes = data instanceof Uint8Array ? data.slice() : new Uint8Array(await data.arrayBuffer());
  if (!looksLikePdf(bytes)) throw new PdfError('corrupt', msg.corrupt(name));
  const m = await pdfjs();
  const task = m.getDocument({ data: bytes, password, ...PDFJS_DATA, enableXfa: false, verbosity: 0 });
  try {
    const doc = await task.promise;
    if (doc.numPages < 1) throw new PdfError('empty', msg.empty(name));
    return doc;
  } catch (e) {
    void task.destroy();
    if (e instanceof PdfError) throw e;
    const n = (e as { name?: string })?.name;
    if (n === 'PasswordException') {
      const code = (e as { code?: number }).code;
      throw new PdfError('password', code === 2 ? msg.wrongPassword : msg.locked(name));
    }
    throw new PdfError('corrupt', msg.corrupt(name));
  }
}

/** Render one page into a canvas at a CSS width (device pixel ratio aware). */
export async function renderPage(doc: PDFDocumentProxy, pageNumber: number, opts: { width?: number; scale?: number; rotation?: number; canvas?: HTMLCanvasElement; background?: string } = {}): Promise<{ canvas: HTMLCanvasElement; scale: number; width: number; height: number }> {
  const page: PDFPageProxy = await doc.getPage(pageNumber);
  try {
    const rotation = (((page.rotate + (opts.rotation || 0)) % 360) + 360) % 360;
    const base = page.getViewport({ scale: 1, rotation });
    const scale = opts.scale ?? (opts.width ? opts.width / base.width : 1);
    const dpr = Math.min(2, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
    const vp = page.getViewport({ scale: scale * (opts.scale ? 1 : dpr), rotation });
    const canvas = opts.canvas || document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(vp.width));
    canvas.height = Math.max(1, Math.floor(vp.height));
    await page.render({ canvas, viewport: vp, background: opts.background || '#ffffff' } as Parameters<PDFPageProxy['render']>[0]).promise;
    return { canvas, scale, width: base.width, height: base.height };
  } finally {
    page.cleanup();
  }
}

/**
 * Lazy thumbnail renderer. Call `observe(canvas, doc, pageNumber, rotation)`; the canvas renders when it nears the
 * viewport. Rendering is queued and runs at most two at a time.
 */
export class LazyThumbs {
  private io: IntersectionObserver | null = null;
  private jobs = new Map<Element, () => Promise<void>>();
  private queue: (() => Promise<void>)[] = [];
  private running = 0;
  private dead = false;
  constructor(private width = 150) {
    if (typeof IntersectionObserver !== 'undefined') {
      this.io = new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const job = this.jobs.get(e.target);
          if (job) { this.jobs.delete(e.target); this.io?.unobserve(e.target); this.queue.push(job); }
        }
        this.pump();
      }, { rootMargin: '400px 0px' });
    }
  }
  observe(canvas: HTMLCanvasElement, doc: PDFDocumentProxy, pageNumber: number, rotation = 0) {
    const job = async () => {
      if (this.dead || !canvas.isConnected) return;
      try { await renderPage(doc, pageNumber, { width: this.width, rotation, canvas }); canvas.dataset.rendered = 'true'; }
      catch { canvas.dataset.rendered = 'failed'; }
    };
    if (!this.io) { this.queue.push(job); this.pump(); return; }
    this.jobs.set(canvas, job);
    this.io.observe(canvas);
  }
  private pump() {
    while (this.running < 2 && this.queue.length) {
      const job = this.queue.shift()!;
      this.running++;
      job().finally(() => { this.running--; this.pump(); });
    }
  }
  destroy() { this.dead = true; this.io?.disconnect(); this.jobs.clear(); this.queue = []; }
}

/** Page sizes (visual, after rotation) for every page. Fast: reads only page dictionaries. */
export async function pageSizes(doc: PDFDocumentProxy): Promise<{ width: number; height: number; rotate: number }[]> {
  const out: { width: number; height: number; rotate: number }[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const p = await doc.getPage(i);
    const vp = p.getViewport({ scale: 1 });
    out.push({ width: vp.width, height: vp.height, rotate: p.rotate });
  }
  return out;
}

/** Release a document and its worker resources (pdf.js 6 closes through the loading task). */
export function closePdf(doc: PDFDocumentProxy | null | undefined): Promise<void> {
  if (!doc) return Promise.resolve();
  try { return doc.loadingTask.destroy().catch(() => undefined); } catch { return Promise.resolve(); }
}
