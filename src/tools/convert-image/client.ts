/**
 * Page-side helpers shared by the image tools: run the image worker, load any image into a bitmap
 * (HEIC, TIFF and JPEG XL go through the worker), previews with revoked object URLs, the batch queue,
 * a before/after slider, and the size statement. Small on purpose: codecs live in the worker.
 */
import type { ToolContext, StatementLine } from '../../kit/types';
import { h, button, progress, dropZone, announce, range, field } from '../../kit/dom';
import { runJob, isAbort } from '../../kit/job';
import { formatBytes, formatDuration, plural, sizeChange } from '../../kit/format';
import { makeFile, renameExt, extOf } from '../../kit/files';
import { FORMAT_INFO, sniff, unreadableMessage, type OutFormat } from './formats';
import type { PipeItem, PipeSettings, PipeResult, WorkerIn } from './image.worker';
import type { Pixels } from './containers';

export const imageWorker = () => new Worker(new URL('./image.worker.ts', import.meta.url), { type: 'module' });

export function runImageJob<T>(input: WorkerIn, opts: { signal?: AbortSignal; onProgress?: (p: number, l?: string) => void; transfer?: Transferable[] } = {}) {
  return runJob<T>(imageWorker, input, opts);
}

let styled = false;
/** Inject the shared image-tool CSS once per page. */
export function imageStyles(): HTMLStyleElement | null {
  if (styled) return null;
  styled = true;
  return h('style', null, CSS);
}

const CSS = `
.im-queue { display: grid; grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); gap: 12px; list-style: none; margin: 0; padding: 0; }
.im-item { position: relative; display: flex; flex-direction: column; gap: 6px; padding: 8px; background: var(--card); border: 1.5px solid var(--rule); border-radius: 8px; min-width: 0; }
.im-item.is-selected { border-color: var(--ink); box-shadow: 0 2px 0 var(--ink); }
.im-item__img { display: grid; place-items: center; aspect-ratio: 4 / 3; background: repeating-conic-gradient(var(--paper-2) 0% 25%, var(--card) 0% 50%) 50% / 14px 14px; border-radius: 4px; overflow: hidden; }
.im-item__img img { width: 100%; height: 100%; object-fit: contain; }
.im-item__name { font: 400 12.5px/1.3 var(--mono); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.im-item__meta { font: 400 12px/1.3 var(--mono); color: var(--muted); }
.im-item__rm { position: absolute; top: 4px; right: 4px; width: 32px; height: 32px; border: 1px solid var(--rule-strong); border-radius: 6px; background: var(--card); color: var(--ink); font-size: 18px; line-height: 1; cursor: pointer; }
.im-item__rm:hover { border-color: var(--ink); }
.im-item__pick { all: unset; cursor: pointer; display: flex; flex-direction: column; gap: 6px; min-width: 0; border-radius: 4px; }
.im-item__pick:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.im-ba { position: relative; overflow: hidden; border-radius: 8px; border: 1px solid var(--rule); background: repeating-conic-gradient(var(--paper-2) 0% 25%, var(--card) 0% 50%) 50% / 20px 20px; touch-action: none; user-select: none; }
.im-ba img { display: block; width: 100%; height: auto; max-height: none; }
.im-ba__top { position: absolute; inset: 0; }
.im-ba__top img { width: 100%; height: 100%; object-fit: contain; }
.im-ba__line { position: absolute; top: 0; bottom: 0; width: 2px; background: var(--card); box-shadow: 0 0 0 1px var(--ink); pointer-events: none; }
.im-ba__tag { position: absolute; top: 8px; font: 600 11px/1 var(--mono); letter-spacing: 0.08em; text-transform: uppercase; padding: 5px 7px; border-radius: 4px; background: var(--ink); color: var(--on-ink); }
.im-ba__tag--l { left: 8px; } .im-ba__tag--r { right: 8px; }
.im-opts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); gap: 14px 16px; align-items: end; }
.im-swatch { width: 28px; height: 28px; border-radius: 6px; border: 1px solid var(--rule-strong); flex: none; }
`;

/** Read a decoded-pixel copy of any supported image (worker for HEIC, TIFF, JPEG XL, ICO). */
export async function decodeInWorker(file: File, max?: number, signal?: AbortSignal): Promise<{ pixels: Pixels; width: number; height: number; label: string }> {
  const bytes = await file.arrayBuffer();
  return runImageJob({ kind: 'decode', bytes, name: file.name, max }, { signal, transfer: [bytes] });
}

/** Rasterise an SVG file on the page. Width/height come from the SVG (or its viewBox); `scale` multiplies them. */
export async function rasterizeSvg(file: Blob, opts: { scale?: number; width?: number; background?: string | null; name?: string } = {}): Promise<Pixels> {
  const { prepareSvg } = await import('../svg-to-png/logic');
  const text = await file.text();
  const prep = prepareSvg(text);
  if (!prep) throw new Error(`${opts.name || 'This file'} is not a valid SVG.`);
  const scale = opts.width ? opts.width / prep.width : opts.scale || 1;
  const W = Math.max(1, Math.round(prep.width * scale)), H = Math.max(1, Math.round(prep.height * scale));
  if (W * H > 16_000_000) throw new Error('That size is too large to draw. Keep it under 16 million pixels.');
  const url = URL.createObjectURL(new Blob([prep.svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode().catch(() => { throw new Error(`${opts.name || 'This SVG'} could not be drawn. It may be damaged or use features browsers block in images.`); });
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    if (opts.background) { g.fillStyle = opts.background; g.fillRect(0, 0, W, H); }
    g.drawImage(img, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H);
    return { data: d.data, width: W, height: H };
  } finally { URL.revokeObjectURL(url); }
}

export interface Loaded { bitmap: ImageBitmap; width: number; height: number; label: string; /** Size of the full image (the bitmap may be a smaller preview). */ fullWidth: number; fullHeight: number }

/** Load any supported image as an ImageBitmap for canvas tools (EXIF orientation applied). */
export async function loadBitmap(file: File, opts: { max?: number; signal?: AbortSignal } = {}): Promise<Loaded> {
  const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  const fmt = sniff(head);
  if (!fmt) throw new Error(unreadableMessage(file.name));
  if (fmt === 'svg') {
    const px = await rasterizeSvg(file, { name: file.name, width: undefined, scale: 2 });
    const bitmap = await createImageBitmap(new ImageData(px.data as Uint8ClampedArray<ArrayBuffer>, px.width, px.height));
    return { bitmap, width: px.width, height: px.height, label: 'SVG', fullWidth: px.width, fullHeight: px.height };
  }
  if (!['heic', 'tiff', 'jxl'].includes(fmt)) {
    try {
      const bitmap = await createImageBitmap(file);
      return { bitmap, width: bitmap.width, height: bitmap.height, label: FORMAT_INFO[fmt].label, fullWidth: bitmap.width, fullHeight: bitmap.height };
    } catch { /* fall back to the worker */ }
  }
  try {
    const d = await decodeInWorker(file, opts.max, opts.signal);
    const bitmap = await createImageBitmap(new ImageData(d.pixels.data as Uint8ClampedArray<ArrayBuffer>, d.pixels.width, d.pixels.height));
    return { bitmap, width: d.pixels.width, height: d.pixels.height, label: d.label, fullWidth: d.width, fullHeight: d.height };
  } catch (e) {
    if (isAbort(e)) throw e;
    throw new Error(e instanceof Error && e.message ? e.message : unreadableMessage(file.name));
  }
}

/** Pixels of a bitmap (for sending to a worker). */
export function bitmapPixels(bmp: ImageBitmap | HTMLCanvasElement | OffscreenCanvas, w = bmp.width, h = bmp.height): Pixels {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(bmp as CanvasImageSource, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h);
  return { data: d.data, width: w, height: h };
}

/** Encode pixels in the worker (any output format). */
export async function encodePixels(px: Pixels, format: OutFormat, options: Parameters<typeof runImageJob>[0] extends never ? never : Record<string, unknown> = {}, signal?: AbortSignal): Promise<Uint8Array> {
  return runImageJob<Uint8Array>({ kind: 'encode', pixels: px, format, options }, { signal, transfer: [px.data.buffer as ArrayBuffer] });
}

/** Encode a canvas: PNG and JPEG through the browser, everything else through the worker. */
export async function encodeCanvas(c: HTMLCanvasElement, format: OutFormat, quality = 90): Promise<Blob> {
  if (format === 'png' || format === 'jpeg') {
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, FORMAT_INFO[format].mime, quality / 100));
    if (blob && blob.type === FORMAT_INFO[format].mime) return blob;
  }
  const bytes = await encodePixels(bitmapPixels(c), format, { quality });
  return new Blob([bytes as BlobPart], { type: FORMAT_INFO[format].mime });
}

/** An object URL for showing any image in an <img>: native when the browser can, else a worker preview. */
export async function previewUrl(file: File, max = 640): Promise<string> {
  const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  const fmt = sniff(head);
  if (fmt && !['heic', 'tiff', 'jxl'].includes(fmt)) return URL.createObjectURL(file);
  const d = await decodeInWorker(file, max);
  const c = document.createElement('canvas');
  c.width = d.pixels.width; c.height = d.pixels.height;
  c.getContext('2d')!.putImageData(new ImageData(d.pixels.data as Uint8ClampedArray<ArrayBuffer>, c.width, c.height), 0, 0);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
  return URL.createObjectURL(blob!);
}

/** Read files into pipeline items. SVGs are drawn on the page first. */
export async function toItems(files: File[], svgScale = 1): Promise<{ items: PipeItem[]; transfer: ArrayBuffer[]; errors: string[] }> {
  const items: PipeItem[] = [];
  const transfer: ArrayBuffer[] = [];
  const errors: string[] = [];
  for (const f of files) {
    const head = new Uint8Array(await f.slice(0, 4096).arrayBuffer());
    if (sniff(head) === 'svg' || /\.svg$/i.test(f.name)) {
      try { const px = await rasterizeSvg(f, { scale: svgScale, name: f.name }); items.push({ name: f.name, pixels: px, size: f.size }); transfer.push(px.data.buffer as ArrayBuffer); }
      catch (e) { errors.push(e instanceof Error ? e.message : `${f.name} could not be drawn.`); }
      continue;
    }
    const bytes = await f.arrayBuffer();
    items.push({ name: f.name, bytes, size: f.size });
    transfer.push(bytes);
  }
  return { items, transfer, errors };
}

export async function runPipeline(files: File[], settings: PipeSettings, opts: { signal?: AbortSignal; onProgress?: (p: number, l?: string) => void; svgScale?: number; opsFor?: (name: string, index: number) => PipeSettings['ops'] | undefined } = {}) {
  const { items, transfer, errors } = await toItems(files, opts.svgScale);
  if (opts.opsFor) items.forEach((it, i) => { const o = opts.opsFor!(it.name, i); if (o) it.ops = o; });
  const results = items.length ? await runImageJob<PipeResult[]>({ kind: 'pipeline', items, settings }, { ...opts, transfer }) : [];
  return { results, errors };
}

/** Output name for a result, keeping the base name. */
export function outName(name: string, format: OutFormat, suffix = ''): string {
  const ext = FORMAT_INFO[format].ext;
  if (!suffix && extOf(name) === ext) return name;
  return renameExt(name, ext, suffix);
}

export function resultFiles(results: PipeResult[], suffix = ''): File[] {
  return results.filter((r) => r.ok && r.bytes).map((r) => makeFile(r.bytes!, outName(r.name, r.format!, suffix), FORMAT_INFO[r.format!].mime));
}

/** Statement lines with before and after sizes, and the total saved. */
export function sizeStatement(rows: { name: string; before: number; after: number; note?: string }[]): { lines: StatementLine[]; total: StatementLine; saved: number; before: number; after: number } {
  const before = rows.reduce((s, r) => s + r.before, 0);
  const after = rows.reduce((s, r) => s + r.after, 0);
  const lines = rows.slice(0, 12).map((r) => ({ label: r.name, value: r.note || `${formatBytes(r.before)} to ${formatBytes(r.after)}` }));
  if (rows.length > 12) lines.push({ label: `and ${rows.length - 12} more`, value: '' });
  const saved = before - after;
  const total = saved > 0
    ? { label: 'SAVED', value: `${formatBytes(saved)} (${Math.round((saved / before) * 100)}%)` }
    : { label: 'TOTAL', value: `${formatBytes(after)}${before ? ` (${sizeChange(before, after)})` : ''}` };
  return { lines, total, saved, before, after };
}

export const took = (t0: number) => `Took ${formatDuration(performance.now() - t0)}.`;

// The batch queue ------------------------------------------------------------------------------

export interface QueueOptions {
  ctx: ToolContext;
  accept: string[];
  label: string;
  hint?: string;
  multiple?: boolean;
  /** Called whenever files change. */
  onChange?(files: File[]): void;
  /** Called when a thumbnail is chosen (for single-image previews). */
  onSelect?(file: File, index: number): void;
  wrongType?: string;
}

/** Drop zone plus a grid of thumbnails with remove buttons. Revokes its object URLs. */
export function imageQueue(o: QueueOptions) {
  let files: File[] = [];
  let selected = 0;
  const urls = new Map<File, Promise<string>>();
  const list = h('ul', { class: 'im-queue', 'aria-label': 'Chosen images' });
  const drop = dropZone({
    accept: o.accept, multiple: o.multiple !== false, label: o.label, hint: o.hint || 'or click to choose. Nothing is uploaded.',
    onFiles: (f) => { o.ctx.error(null); add(f); },
    onReject: (bad) => o.ctx.error(`${bad[0].name} is not a supported file. ${o.wrongType || 'This tool opens images such as JPG, PNG, WebP and HEIC.'}`),
  });
  const urlFor = (f: File) => {
    if (!urls.has(f)) urls.set(f, previewUrl(f, 360).catch(() => ''));
    return urls.get(f)!;
  };
  const release = (f: File) => { const u = urls.get(f); urls.delete(f); u?.then((x) => x && URL.revokeObjectURL(x)); };
  const paint = () => {
    list.replaceChildren(...files.map((f, i) => {
      const img = h('img', { alt: `Preview of ${f.name}`, decoding: 'async' }) as HTMLImageElement;
      urlFor(f).then((u) => { if (u) img.src = u; else img.replaceWith(h('span', { class: 'im-item__meta' }, 'No preview')); });
      const body = [h('div', { class: 'im-item__img' }, img), h('span', { class: 'im-item__name', title: f.name }, f.name), h('span', { class: 'im-item__meta' }, formatBytes(f.size))];
      return h('li', { class: `im-item${o.onSelect && i === selected ? ' is-selected' : ''}` },
        o.onSelect ? h('button', { type: 'button', class: 'im-item__pick', 'aria-pressed': String(i === selected), 'aria-label': `Preview ${f.name}`, onclick: () => select(i) }, body) : body,
        h('button', { type: 'button', class: 'im-item__rm', 'aria-label': `Remove ${f.name}`, onclick: () => remove(i) }, '×'));
    }));
    list.hidden = !files.length;
  };
  const select = (i: number) => { selected = i; paint(); if (files[i]) o.onSelect?.(files[i], i); };
  const add = (f: File[]) => {
    files = o.multiple === false ? f.slice(0, 1) : [...files, ...f];
    if (o.multiple === false) { urls.forEach((_, k) => { if (!files.includes(k)) release(k); }); selected = 0; }
    paint(); o.onChange?.(files);
    if (o.onSelect && files.length) o.onSelect(files[selected] || files[0], selected);
  };
  const remove = (i: number) => {
    const [f] = files.splice(i, 1); if (f) release(f);
    if (selected >= files.length) selected = Math.max(0, files.length - 1);
    paint(); o.onChange?.(files);
    if (o.onSelect && files.length) o.onSelect(files[selected], selected);
    announce(`Removed ${f?.name}.`);
  };
  const el = h('div', { class: 'stack' }, drop, list);
  list.hidden = true;
  return {
    el, drop,
    get files() { return files; },
    get selected() { return selected; },
    add, remove,
    clear() { files.forEach(release); files = []; paint(); o.onChange?.(files); },
    destroy() { files.forEach(release); },
  };
}

// Run controls --------------------------------------------------------------------------------

/** Primary button, Cancel and progress, wired to an AbortController. */
export function runControls(label: string, run: (signal: AbortSignal, prog: ReturnType<typeof progress>) => Promise<void>) {
  const prog = progress();
  let ctrl: AbortController | null = null;
  const go = button(label, async () => {
    ctrl = new AbortController(); cancel.hidden = false; go.disabled = true;
    try { await run(ctrl.signal, prog); }
    finally { prog.hide(); cancel.hidden = true; go.disabled = !enabled; ctrl = null; }
  }, '', { disabled: true });
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  let enabled = false;
  const el = h('div', { class: 'stack', style: 'gap:10px' }, h('div', { class: 'row' }, go, cancel), prog.el);
  return { el, go, prog, setEnabled(v: boolean) { enabled = v; if (!ctrl) go.disabled = !v; } };
}

/** Report failed files in the tool's error region. */
export function reportFailures(ctx: ToolContext, results: PipeResult[], extra: string[] = []) {
  const bad = [...extra, ...results.filter((r) => !r.ok).map((r) => r.error || `${r.name} failed.`)];
  if (!bad.length) return;
  ctx.error(bad.length === 1 ? bad[0] : `${plural(bad.length, 'file')} could not be processed. ${bad.slice(0, 3).join(' ')}`);
}

// Before / after slider ---------------------------------------------------------------------------

/** Two images stacked with a draggable divider; also driven by a labelled range for keyboards. */
/** Lower-cases a word label (Before to before) but keeps single letters like A and B as they are. */
const low = (l: string) => (l.length > 1 ? l.toLowerCase() : l);

export function beforeAfter(beforeUrl: string, afterUrl: string, labels: [string, string] = ['Before', 'After'], alt = 'Comparison'): HTMLElement {
  const base = h('img', { src: afterUrl, alt: `${alt}: ${labels[1].toLowerCase()}` });
  const top = h('img', { src: beforeUrl, alt: `${alt}: ${labels[0].toLowerCase()}` });
  const topWrap = h('div', { class: 'im-ba__top' }, top);
  const line = h('div', { class: 'im-ba__line', 'aria-hidden': 'true' });
  const box = h('div', { class: 'im-ba' }, base, topWrap, line,
    h('span', { class: 'im-ba__tag im-ba__tag--l', 'aria-hidden': 'true' }, labels[0]), h('span', { class: 'im-ba__tag im-ba__tag--r', 'aria-hidden': 'true' }, labels[1]));
  const set = (v: number) => { topWrap.style.clipPath = `inset(0 ${100 - v}% 0 0)`; line.style.left = `calc(${v}% - 1px)`; slider.value = String(v); };
  const slider = range(0, 100, 1, 50, set);
  const drag = (e: PointerEvent) => { const r = box.getBoundingClientRect(); set(Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * 100)); };
  box.addEventListener('pointerdown', (e) => { box.setPointerCapture(e.pointerId); drag(e); });
  box.addEventListener('pointermove', (e) => { if (box.hasPointerCapture(e.pointerId)) drag(e); });
  set(50);
  return h('div', { class: 'stack', style: 'gap:8px' }, box, field(`Slide to compare ${low(labels[0])} and ${low(labels[1])}`, slider));
}

export { isAbort };

/** A labelled range whose label shows the value ("Quality 80"). */
export function valueRange(label: string, min: number, max: number, step: number, value: number, onInput: (v: number) => void, unit = '', hint?: string) {
  const r = range(min, max, step, value, (v) => { lab.textContent = `${label}: ${v}${unit}`; onInput(v); });
  const f = field(`${label}: ${value}${unit}`, r, hint);
  const lab = f.querySelector('label')!;
  return Object.assign(f, { input: r, set(v: number) { r.value = String(v); lab.textContent = `${label}: ${v}${unit}`; } });
}

/** Hex colour to RGB. */
export function hexRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const n = m ? parseInt(m[1], 16) : 0xffffff;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** The standard ending for a batch run: outputs, failures, statement. */
export function finishBatch(ctx: ToolContext, o: { title: string; results: PipeResult[]; files: File[]; inputs: File[]; errors?: string[]; t0: number; suffix?: string; summary?: (saved: number) => string; note?: string; showSaving?: boolean; lineNote?: (r: PipeResult) => string | undefined }) {
  const ok = o.results.filter((r) => r.ok && r.bytes);
  reportFailures(ctx, o.results, o.errors);
  if (!ok.length) return;
  const byName = new Map(o.inputs.map((f) => [f.name, f]));
  const outs = resultFiles(ok, o.suffix);
  const rows = ok.map((r, i) => ({ name: outs[i].name, before: byName.get(r.name)?.size || 0, after: outs[i].size, note: o.lineNote?.(r) }));
  const st = sizeStatement(rows);
  const summary = o.summary ? o.summary(st.saved) : `${plural(outs.length, 'image')} ready, ${formatBytes(st.after)} in total.`;
  ctx.emitResult({ files: outs, summary });
  const total = o.showSaving ? st.total : { label: outs.length === 1 ? 'OUTPUT' : `${outs.length} FILES`, value: formatBytes(st.after) };
  ctx.statement({ title: o.title, lines: st.lines, total, note: `${o.note ? `${o.note} ` : ''}${took(o.t0)}` });
  announce(summary);
  return { outs, st };
}
