import type { ToolContext } from '../../kit/types';
import { h, field, segmented, button, input, checkbox, progress, announce } from '../../kit/dom';
import { runJob, isAbort } from '../../kit/job';
import { makeFile } from '../../kit/files';
import { formatBytes, formatDuration } from '../../kit/format';
import { imageStrip, STRIP_CSS, type Entry } from './frames';
import { frameSize, fitRect, writtenMs, cycleMs, loopCounts, MAX_FRAMES } from './logic';
import type { GifMakeJob, GifMakeResult } from './worker';

const CSS = `${STRIP_CSS}
.gm-prev { display: grid; place-items: center; padding: 12px; }
.gm-prev canvas { max-width: 100%; max-height: 360px; height: auto; image-rendering: auto; }
.gm-out img { display: block; max-width: 100%; max-height: 360px; margin: 0 auto; }
.gm-delay { max-width: 160px; }
`;

const webpOk = (() => {
  try { const c = document.createElement('canvas'); c.width = c.height = 1; return c.toDataURL('image/webp').startsWith('data:image/webp'); } catch { return false; }
})();

export function mount(root: HTMLElement, ctx: ToolContext) {
  let entries: Entry[] = [];
  let width: string = '480';
  let fit: 'contain' | 'cover' | 'stretch' = 'contain';
  let loop = 'forever';
  let format: 'gif' | 'webp' = 'gif';
  let ctrl: AbortController | null = null;
  let timer = 0;
  let outUrl = '';
  const bg = input({ type: 'color', value: '#ffffff', 'aria-describedby': undefined, style: 'width:64px;min-height:44px;padding:4px' }) as HTMLInputElement;
  const transparent = checkbox('Transparent background', false, () => { bgField.hidden = transparent.input.checked; preview(); });
  const delay = input({ type: 'number', min: '20', max: '10000', step: '10', value: '500', inputmode: 'numeric', class: 'input gm-delay' }) as HTMLInputElement;
  const canvas = h('canvas', { width: 1, height: 1, role: 'img', 'aria-label': 'Animated preview of the frames' }) as HTMLCanvasElement;
  const prevWrap = h('div', { class: 'preview gm-prev', hidden: true }, canvas);
  const info = h('p', { class: 'muted', style: 'font-size:14px', 'aria-live': 'polite', 'data-gif-info': '' });
  const opts = h('div', { class: 'panel stack', hidden: true });
  const outSlot = h('div', { class: 'gm-out' });
  const prog = progress();
  const go = button('Make GIF', () => run(), '', { disabled: true });
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });

  const strip = imageStrip(ctx, {
    label: 'Drop images for the animation', hint: 'Two or more, in any order. You can reorder them next. Nothing is uploaded.', max: MAX_FRAMES,
    onChange: (e) => { entries = e; refresh(); },
    onBusy: (b) => { if (b) prog.busy('Reading images'); else prog.hide(); },
  });

  const delayMs = () => { const v = Number(delay.value); return Number.isFinite(v) && v > 0 ? v : 500; };
  const size = () => (entries.length ? frameSize({ w: entries[0].w, h: entries[0].h }, width === 'orig' ? 'orig' : Number(width)) : { w: 0, h: 0 });

  function draw(g: CanvasRenderingContext2D, e: Entry, W: number, H: number) {
    g.clearRect(0, 0, W, H);
    if (!transparent.input.checked) { g.fillStyle = bg.value; g.fillRect(0, 0, W, H); }
    const r = fitRect(e.w, e.h, W, H, fit);
    g.imageSmoothingQuality = 'high';
    g.drawImage(e.bmp, r.x, r.y, r.w, r.h);
  }

  function preview() {
    clearTimeout(timer);
    if (!entries.length) return;
    const { w, h: H } = size();
    const s = Math.min(1, 480 / w);
    canvas.width = Math.max(1, Math.round(w * s)); canvas.height = Math.max(1, Math.round(H * s));
    const g = canvas.getContext('2d')!;
    let i = 0;
    const tick = () => {
      if (!canvas.isConnected || !entries.length) return;
      draw(g, entries[i % entries.length], canvas.width, canvas.height);
      i++;
      timer = window.setTimeout(tick, writtenMs(delayMs()));
    };
    tick();
  }

  function refresh() {
    const n = entries.length;
    opts.hidden = !n; prevWrap.hidden = !n;
    go.disabled = n < 2 || !!ctrl;
    if (n) {
      const { w, h: H } = size();
      const total = cycleMs(entries.map(() => delayMs()));
      info.textContent = `${n} ${n === 1 ? 'frame' : 'frames'} at ${w}x${H}, ${formatDuration(total)} per loop.${n < 2 ? ' Add at least one more image.' : ''}${writtenMs(delayMs()) !== delayMs() ? ` GIF delays are stored in hundredths of a second, so ${delayMs()} ms is saved as ${writtenMs(delayMs())} ms.` : ''}`;
    } else info.textContent = '';
    preview();
  }

  async function run() {
    if (entries.length < 2) return;
    ctx.reset(); ctx.error(null);
    const v = Number(delay.value);
    if (!Number.isFinite(v) || v < 20 || v > 10000) { ctx.error('Frame delay must be between 20 and 10000 ms.'); return; }
    ctrl = new AbortController(); go.disabled = true; cancel.hidden = false;
    const t0 = performance.now();
    try {
      const { w, h: H } = size();
      const c = document.createElement('canvas');
      c.width = w; c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true })!;
      const frames: ArrayBuffer[] = [];
      for (let i = 0; i < entries.length; i++) {
        prog.set((i / entries.length) * 0.2, 'Drawing frames');
        draw(g, entries[i], w, H);
        frames.push(g.getImageData(0, 0, w, H).data.buffer as ArrayBuffer);
        if (ctrl.signal.aborted) throw new DOMException('Cancelled', 'AbortError');
      }
      const lc = loopCounts(loop === 'forever' ? 'forever' : loop === 'once' ? 'once' : Number(loop));
      const job: GifMakeJob = { frames, width: w, height: H, delaysMs: entries.map(() => v), format, gifRepeat: lc.gif, webpLoop: lc.webp, transparent: transparent.input.checked };
      const r = await runJob<GifMakeResult>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), job, {
        signal: ctrl.signal, transfer: frames, onProgress: (p, l) => prog.set(0.2 + p * 0.8, l || 'Encoding'),
      });
      const ext = format === 'gif' ? 'gif' : 'webp';
      const file = makeFile(r.bytes as BlobPart, `animation.${ext}`, format === 'gif' ? 'image/gif' : 'image/webp');
      if (outUrl) URL.revokeObjectURL(outUrl);
      outUrl = URL.createObjectURL(file);
      outSlot.replaceChildren(h('p', { class: 'label' }, 'Result'), h('div', { class: 'preview' }, h('img', { src: outUrl, alt: `The animated ${ext.toUpperCase()} you made, ${r.frames} frames` })));
      const loopText = loop === 'forever' ? 'forever' : loop === 'once' ? 'plays once' : `plays ${loop} times`;
      const summary = `${file.name}: ${formatBytes(file.size)}, ${r.frames} frames at ${w}x${H}.`;
      ctx.emitResult({ files: [file], summary });
      ctx.statement({
        title: format === 'gif' ? 'GIF statement' : 'Animated WebP statement',
        lines: [
          { label: 'Frames', value: String(r.frames) },
          { label: 'Size', value: `${w}x${H}` },
          { label: 'Delay', value: `${writtenMs(v)} ms each` },
          { label: 'One loop', value: formatDuration(cycleMs(entries.map(() => v))) },
          { label: 'Loop', value: loopText },
          { label: 'Images in', value: formatBytes(entries.reduce((n, e) => n + e.file.size, 0)) },
          { label: 'Uploaded', value: '0 bytes' },
        ],
        total: { label: 'OUTPUT', value: formatBytes(file.size) },
        note: `Took ${formatDuration(performance.now() - t0)} on this device.`,
      });
      announce(summary);
    } catch (e) {
      if (isAbort(e) || (e instanceof DOMException && e.name === 'AbortError')) announce('Cancelled.');
      else ctx.error(e instanceof Error ? e.message : String(e));
    } finally { prog.hide(); cancel.hidden = true; ctrl = null; go.disabled = entries.length < 2; }
  }

  const bgField = field('Background', bg, 'Fills transparent areas and any bars.');
  bg.addEventListener('input', () => preview());
  delay.addEventListener('input', () => refresh());
  const fmtOpts = [{ value: 'gif', label: 'GIF' }, ...(webpOk ? [{ value: 'webp', label: 'Animated WebP' }] : [])];
  opts.append(
    h('div', { class: 'grid-2' },
      field('Width', segmented('Width', [{ value: '240', label: '240' }, { value: '320', label: '320' }, { value: '480', label: '480' }, { value: '640', label: '640' }, { value: 'orig', label: 'First image' }], width, (x) => { width = x; refresh(); })),
      field('Frame delay (ms)', delay, 'How long each image shows. 500 ms is two frames a second.')),
    h('div', { class: 'grid-2' },
      field('Fit', segmented('Fit', [{ value: 'contain', label: 'Fit whole' }, { value: 'cover', label: 'Fill and crop' }, { value: 'stretch', label: 'Stretch' }], fit, (x) => { fit = x as typeof fit; preview(); }), 'The frame takes the first image\'s shape; other images are fitted into it.'),
      field('Loop', segmented('Loop', [{ value: 'forever', label: 'Forever' }, { value: 'once', label: 'Once' }, { value: '3', label: '3 times' }], loop, (x) => { loop = x; }))),
    h('div', { class: 'grid-2' },
      h('div', { class: 'stack', style: 'gap:6px' }, bgField, transparent),
      field('Format', segmented('Format', fmtOpts, format, (x) => { format = x as typeof format; go.textContent = format === 'gif' ? 'Make GIF' : 'Make WebP'; }), webpOk ? undefined : "This browser can't encode WebP images, so only GIF is offered.")),
    info);
  root.append(h('style', null, CSS), strip.el, prevWrap, opts, h('div', { class: 'row' }, go, cancel), prog.el, outSlot);
  if (ctx.initialFiles.length) void strip.add(ctx.initialFiles);
  return () => { clearTimeout(timer); strip.destroy(); if (outUrl) URL.revokeObjectURL(outUrl); };
}
