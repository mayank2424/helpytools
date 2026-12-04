import type { ToolContext } from '../../kit/types';
import { h, field, segmented, dropZone, announce, debounce, progress } from '../../kit/dom';
import { runJob, isAbort } from '../../kit/job';
import { makeFile } from '../../kit/files';
import { formatBytes } from '../../kit/format';
import { loadBitmap, beforeAfter, imageStyles, valueRange } from '../convert-image/client';
import { IMAGE_ACCEPT } from '../gif-maker/frames';
import { workSize, placeB, alignText, percentText, type Size } from './logic';
import type { DiffJob, DiffOut } from './worker';

interface Side { file: File; bmp: ImageBitmap; w: number; h: number }

const CSS = `
.ci-pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); gap: 16px; }
.ci-pair .drop { min-height: 150px; }
.ci-tag { font: 600 11px/1 var(--mono); letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }
.ci-name { font: 400 13px/1.4 var(--mono); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ci-side { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); gap: 12px; }
.ci-side figure { margin: 0; display: flex; flex-direction: column; gap: 6px; }
.ci-side img, .ci-diff img { display: block; width: 100%; height: auto; border: 1px solid var(--rule); border-radius: 8px; background: repeating-conic-gradient(var(--paper-2) 0% 25%, var(--card) 0% 50%) 50% / 16px 16px; }
.ci-side figcaption { font: 500 12px/1.3 var(--mono); color: var(--muted); }
.ci-key { display: inline-block; width: 12px; height: 12px; border-radius: 3px; background: rgb(230, 40, 60); vertical-align: -1px; margin-right: 6px; }
`;

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('The image could not be drawn.'))), 'image/png'));

export function mount(root: HTMLElement, ctx: ToolContext) {
  const sides: [Side | null, Side | null] = [null, null];
  let view: 'side' | 'slider' | 'diff' = 'slider';
  let tolerance = 0;
  let urls: string[] = [];
  let diffUrl = '';
  let ctrl: AbortController | null = null;
  let pixels: { a: Uint8ClampedArray; b: Uint8ClampedArray; frame: Size } | null = null;
  const names = [h('p', { class: 'ci-name', 'data-a-name': '' }, 'No image yet'), h('p', { class: 'ci-name', 'data-b-name': '' }, 'No image yet')];
  const align = h('p', { class: 'notice', hidden: true, 'data-align': '' });
  const stats = h('div', { class: 'stat-row', hidden: true, 'aria-live': 'polite' });
  const viewSlot = h('div', { class: 'stack' });
  const controls = h('div', { class: 'panel stack', hidden: true });
  const prog = progress();
  const tol = valueRange('Tolerance', 0, 64, 1, 0, (v) => { tolerance = v; diffSoon(); }, '', 'A pixel counts as changed when a colour channel differs by more than this (0 to 255). Raise it to ignore compression noise.');

  const zone = (i: 0 | 1) => dropZone({
    accept: IMAGE_ACCEPT, multiple: false, label: i === 0 ? 'Drop image A' : 'Drop image B', hint: i === 0 ? 'The original, or the before' : 'The changed one, or the after',
    onFiles: async ([f]) => {
      ctx.error(null);
      try {
        const l = await loadBitmap(f);
        sides[i]?.bmp.close();
        sides[i] = { file: f, bmp: l.bitmap, w: l.width, h: l.height };
        names[i].textContent = `${f.name}, ${l.width}x${l.height}`;
        await prepare();
      } catch (e) { if (!isAbort(e)) ctx.error(e instanceof Error && e.message ? e.message : `${f.name} could not be read as an image.`); }
    },
    onReject: (bad) => ctx.error(`${bad[0].name} is not an image. This tool compares JPG, PNG, WebP, GIF, AVIF, HEIC, TIFF, BMP and SVG files.`),
  });

  async function prepare() {
    const [A, B] = sides;
    if (!A || !B) return;
    const frame = workSize({ w: A.w, h: A.h });
    const p = placeB({ w: A.w, h: A.h }, { w: B.w, h: B.h }, frame);
    const ca = document.createElement('canvas'); ca.width = frame.w; ca.height = frame.h;
    const ga = ca.getContext('2d', { willReadFrequently: true })!;
    ga.drawImage(A.bmp, 0, 0, frame.w, frame.h);
    const cb = document.createElement('canvas'); cb.width = frame.w; cb.height = frame.h;
    const gb = cb.getContext('2d', { willReadFrequently: true })!;
    gb.imageSmoothingQuality = 'high';
    gb.drawImage(B.bmp, p.x, p.y, p.w, p.h);
    pixels = { a: ga.getImageData(0, 0, frame.w, frame.h).data, b: gb.getImageData(0, 0, frame.w, frame.h).data, frame };
    urls.forEach((u) => URL.revokeObjectURL(u));
    urls = [URL.createObjectURL(await toBlob(ca)), URL.createObjectURL(await toBlob(cb))];
    align.textContent = alignText({ w: A.w, h: A.h }, { w: B.w, h: B.h }, frame, p);
    align.hidden = false; controls.hidden = false;
    await diff();
  }

  const diffSoon = debounce(() => void diff(), 150);
  async function diff() {
    if (!pixels || !sides[0] || !sides[1]) return;
    ctrl?.abort();
    const c = new AbortController(); ctrl = c;
    const { frame } = pixels;
    const a = pixels.a.slice().buffer as ArrayBuffer;
    const b = pixels.b.slice().buffer as ArrayBuffer;
    prog.busy('Comparing pixels');
    try {
      const r = await runJob<DiffOut>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), { a, b, w: frame.w, h: frame.h, tolerance } satisfies DiffJob, { signal: c.signal, transfer: [a, b] });
      const cv = document.createElement('canvas'); cv.width = frame.w; cv.height = frame.h;
      cv.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(r.image), frame.w, frame.h), 0, 0);
      const blob = await toBlob(cv);
      if (diffUrl) URL.revokeObjectURL(diffUrl);
      diffUrl = URL.createObjectURL(blob);
      const pct = percentText(r.changed, r.total);
      stats.replaceChildren(
        h('div', { class: 'stat', 'data-diff-pct': '' }, h('b', null, pct), h('span', null, 'Pixels changed')),
        h('div', { class: 'stat' }, h('b', null, r.changed.toLocaleString('en')), h('span', null, `of ${r.total.toLocaleString('en')}`)),
        h('div', { class: 'stat' }, h('b', null, String(r.maxDelta)), h('span', null, 'Largest difference')));
      stats.hidden = false;
      paintView();
      const A = sides[0]!; const B = sides[1]!;
      const file = makeFile(blob, 'difference.png', 'image/png');
      ctx.reset();
      const summary = r.changed ? `${pct} of pixels changed (${r.changed.toLocaleString('en')} of ${r.total.toLocaleString('en')}).` : 'The images are identical at this tolerance.';
      ctx.emitResult({ files: [file], summary: `${summary} The difference image marks changed pixels in red.` });
      ctx.statement({
        title: 'Comparison statement',
        lines: [
          { label: 'Image A', value: `${A.w}x${A.h}` },
          { label: 'Image B', value: `${B.w}x${B.h}` },
          { label: 'Compared at', value: `${frame.w}x${frame.h}` },
          { label: 'Tolerance', value: String(tolerance) },
          { label: 'Changed pixels', value: r.changed.toLocaleString('en') },
          { label: 'Difference image', value: formatBytes(file.size) },
          { label: 'Uploaded', value: '0 bytes' },
        ],
        total: { label: 'CHANGED', value: pct },
      });
      announce(summary);
    } catch (e) { if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e)); }
    finally { if (ctrl === c) { prog.hide(); ctrl = null; } }
  }

  function paintView() {
    if (urls.length < 2) return;
    const [A, B] = sides;
    if (view === 'side') {
      viewSlot.replaceChildren(h('div', { class: 'ci-side' },
        h('figure', null, h('img', { src: urls[0], alt: `Image A: ${A?.file.name}` }), h('figcaption', null, `A: ${A?.file.name}`)),
        h('figure', null, h('img', { src: urls[1], alt: `Image B: ${B?.file.name}, lined up with A` }), h('figcaption', null, `B: ${B?.file.name}`))));
    } else if (view === 'slider') {
      viewSlot.replaceChildren(beforeAfter(urls[0], urls[1], ['A', 'B'], 'Image comparison'));
    } else {
      viewSlot.replaceChildren(h('div', { class: 'ci-diff stack', style: 'gap:8px' },
        diffUrl ? h('img', { src: diffUrl, alt: 'Difference image: changed pixels in red over a faded copy of image A', 'data-diff-img': '' }) : '',
        h('p', { class: 'muted', style: 'font-size:13px' }, h('span', { class: 'ci-key', 'aria-hidden': 'true' }), 'Changed pixels. Everything else is a faded copy of image A.')));
    }
  }

  controls.append(
    field('View', segmented('View', [{ value: 'side', label: 'Side by side' }, { value: 'slider', label: 'Slider' }, { value: 'diff', label: 'Difference' }], view, (v) => { view = v as typeof view; paintView(); })),
    tol);
  root.append(h('style', null, CSS), imageStyles() || '',
    h('div', { class: 'ci-pair' },
      h('div', { class: 'stack', style: 'gap:8px' }, h('p', { class: 'ci-tag' }, 'Image A'), zone(0), names[0]),
      h('div', { class: 'stack', style: 'gap:8px' }, h('p', { class: 'ci-tag' }, 'Image B'), zone(1), names[1])),
    align, controls, prog.el, stats, viewSlot);
  if (ctx.initialFiles.length >= 2) {
    void (async () => {
      for (const i of [0, 1] as const) {
        const f = ctx.initialFiles[i];
        try { const l = await loadBitmap(f); sides[i] = { file: f, bmp: l.bitmap, w: l.width, h: l.height }; names[i].textContent = `${f.name}, ${l.width}x${l.height}`; }
        catch (e) { ctx.error(e instanceof Error ? e.message : String(e)); return; }
      }
      await prepare();
    })();
  }
  return () => { ctrl?.abort(); urls.forEach((u) => URL.revokeObjectURL(u)); if (diffUrl) URL.revokeObjectURL(diffUrl); sides.forEach((s) => s?.bmp.close()); };
}
