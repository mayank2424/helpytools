import type { ToolContext } from '../../kit/types';
import { h, button, segmented, checkbox, announce } from '../../kit/dom';
import { formatBytes, plural } from '../../kit/format';
import { makeFile } from '../../kit/files';
import { imageQueue, imageStyles, runControls, loadBitmap, took, isAbort } from '../convert-image/client';
import { SLOTS, PLATFORMS, NOT_LISTED, CHECKED, type Slot } from './sizes';
import { coverRect, panFocal, slotFileName, ratioLabel, clamp } from './logic';
import { makeCanvas, ctx2d, encodeUnder, attachPan, previewCopy } from './canvas';

const CSS = `
.sz-src { position: relative; width: fit-content; max-width: 100%; margin: 0 auto; touch-action: none; cursor: crosshair; border-radius: 6px; overflow: hidden; }
.sz-src canvas { display: block; max-width: 100%; max-height: 46vh; width: auto; height: auto; }
.sz-src:focus-visible { outline: 3px solid var(--amber); outline-offset: 2px; }
.sz-dot { position: absolute; width: 26px; height: 26px; margin: -13px 0 0 -13px; border-radius: 50%; border: 2px solid #fff; box-shadow: 0 0 0 1.5px #1B1A17, inset 0 0 0 1.5px #1B1A17; pointer-events: none; }
.sz-group { display: flex; flex-direction: column; gap: 10px; }
.sz-group__head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; border-bottom: 1px solid var(--rule); padding-bottom: 6px; }
.sz-group__head h3 { margin: 0; font: 600 15px/1.2 var(--sans); }
.sz-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr)); gap: 14px; list-style: none; margin: 0; padding: 0; }
.sz-card { display: flex; flex-direction: column; gap: 8px; padding: 10px; background: var(--card); border: 1.5px solid var(--rule); border-radius: 8px; min-width: 0; }
.sz-card.is-off { opacity: 0.6; }
.sz-card__view { display: grid; place-items: center; height: 170px; background: var(--paper-2); border-radius: 4px; overflow: hidden; }
.sz-card__view canvas { display: block; max-width: 100%; max-height: 170px; cursor: grab; touch-action: none; }
.sz-card__view canvas.is-dragging { cursor: grabbing; }
.sz-card__view canvas:focus-visible { outline: 3px solid var(--amber); outline-offset: -3px; }
.sz-card__meta { display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: center; font: 400 12.5px/1.3 var(--mono); color: var(--muted); }
.sz-card__meta a { color: var(--ink-2); }
.sz-card__note { margin: 0; font-size: 13px; color: var(--muted); }
.sz-card .check { font-weight: 600; }
.sz-reset { margin-left: auto; }
.sz-missing { margin: 0; padding-left: 18px; font-size: 14px; color: var(--ink-2); }
`;

const FORMATS = [{ value: 'jpg', label: 'JPG' }, { value: 'png', label: 'PNG' }];
const VIEW = 170;

/** PRESET keys: `slots` (comma separated slot ids from sizes.ts, the only ones ticked at the start; unknown ids are ignored). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  let full: ImageBitmap | null = null;
  let prev: HTMLCanvasElement | ImageBitmap | null = null;
  let name = 'image';
  let format: 'jpg' | 'png' = 'jpg';
  let focal = { x: 0.5, y: 0.5 };
  const own = new Map<string, { x: number; y: number }>();
  const picked = typeof ctx.preset.slots === 'string' ? ctx.preset.slots.split(',').map((x) => x.trim()).filter((x) => SLOTS.some((s) => s.id === x)) : [];
  const on = new Set(picked.length ? picked : SLOTS.map((x) => x.id));
  const views = new Map<string, { canvas: HTMLCanvasElement; card: HTMLElement; box: ReturnType<typeof checkbox>; reset: HTMLButtonElement }>();

  const srcCanvas = h('canvas', { role: 'img', 'aria-label': 'Your image with the shared focal point' }) as HTMLCanvasElement;
  const dot = h('span', { class: 'sz-dot', 'aria-hidden': 'true' });
  const srcWrap = h('div', { class: 'sz-src', tabindex: '0', role: 'group', 'aria-label': 'Shared focal point. Click or drag on the image, or use the arrow keys, to choose what every crop centres on.' }, srcCanvas, dot);
  const count = h('span', { class: 'muted mono', style: 'font-size:13px', 'aria-live': 'polite' });

  const focalOf = (s: Slot) => own.get(s.id) || focal;
  const viewSize = (s: Slot) => { const k = Math.min(VIEW * 1.5 / s.w, VIEW / s.h); return { w: Math.round(s.w * k), h: Math.round(s.h * k) }; };

  const drawSlot = (s: Slot) => {
    const v = views.get(s.id);
    if (!v || !prev) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const vs = viewSize(s);
    const c = v.canvas;
    if (c.width !== Math.round(vs.w * dpr)) { c.width = Math.round(vs.w * dpr); c.height = Math.round(vs.h * dpr); c.style.width = `${vs.w}px`; c.style.height = `${vs.h}px`; }
    const g = ctx2d(c);
    const f = focalOf(s);
    const r = coverRect(prev.width, prev.height, s.w, s.h, f.x, f.y);
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(prev, r.sx, r.sy, r.sw, r.sh, 0, 0, c.width, c.height);
    if (s.circle) {
      g.save(); g.fillStyle = 'rgba(20, 18, 14, 0.5)'; g.beginPath(); g.rect(0, 0, c.width, c.height);
      g.arc(c.width / 2, c.height / 2, Math.min(c.width, c.height) / 2, 0, Math.PI * 2, true); g.fill('evenodd'); g.restore();
    }
    if (s.safe) {
      const sw = (s.safe.w / s.w) * c.width, sh = (s.safe.h / s.h) * c.height;
      g.save(); g.setLineDash([6 * dpr, 4 * dpr]); g.lineWidth = 1.5 * dpr; g.strokeStyle = '#fff';
      g.strokeRect((c.width - sw) / 2, (c.height - sh) / 2, sw, sh); g.restore();
    }
    v.reset.hidden = !own.has(s.id);
  };
  const drawSource = () => {
    if (!prev) return;
    const s = Math.min(1, 900 / Math.max(prev.width, prev.height));
    srcCanvas.width = Math.round(prev.width * s); srcCanvas.height = Math.round(prev.height * s);
    ctx2d(srcCanvas).drawImage(prev, 0, 0, srcCanvas.width, srcCanvas.height);
    placeDot();
  };
  const placeDot = () => { dot.style.left = `${focal.x * 100}%`; dot.style.top = `${focal.y * 100}%`; };
  const drawAll = () => SLOTS.forEach(drawSlot);

  // The shared focal point: click or drag sets it, arrows nudge it.
  const setFocalFromEvent = (e: PointerEvent) => {
    const r = srcCanvas.getBoundingClientRect();
    focal = { x: clamp((e.clientX - r.left) / r.width, 0, 1), y: clamp((e.clientY - r.top) / r.height, 0, 1) };
    placeDot(); drawAll();
  };
  srcWrap.addEventListener('pointerdown', (e) => { srcWrap.setPointerCapture(e.pointerId); setFocalFromEvent(e); });
  srcWrap.addEventListener('pointermove', (e) => { if (srcWrap.hasPointerCapture(e.pointerId)) setFocalFromEvent(e); });
  srcWrap.addEventListener('keydown', (e) => {
    const st = e.shiftKey ? 0.1 : 0.02;
    const d: Record<string, [number, number]> = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] };
    if (!d[e.key]) return;
    e.preventDefault();
    focal = { x: clamp(focal.x + d[e.key][0], 0, 1), y: clamp(focal.y + d[e.key][1], 0, 1) };
    placeDot(); drawAll();
  });

  const paintCount = () => {
    const n = on.size;
    count.textContent = `${plural(n, 'image')} selected`;
    controls.go.textContent = n ? `Export ${plural(n, 'image')}` : 'Export images';
    controls.setEnabled(!!full && n > 0);
  };

  const card = (s: Slot) => {
    const vs = viewSize(s);
    const canvas = h('canvas', { width: vs.w, height: vs.h, tabindex: '0', role: 'img', 'aria-label': `${s.platform} ${s.slot} crop, ${s.w} by ${s.h} pixels. Drag or use the arrow keys to move the picture.` }) as HTMLCanvasElement;
    const box = checkbox(`${s.slot}`, on.has(s.id), (v) => { if (v) on.add(s.id); else on.delete(s.id); cardEl.classList.toggle('is-off', !v); paintCount(); });
    const reset = button('Reset', () => { own.delete(s.id); drawSlot(s); announce(`${s.slot} follows the shared focal point again.`); }, 'ghost', { class: 'btn--sm sz-reset', hidden: true, 'aria-label': `Reset the crop for ${s.platform} ${s.slot}` });
    attachPan(canvas, (dx, dy) => {
      if (!prev) return;
      own.set(s.id, panFocal(focalOf(s), dx, dy, prev.width, prev.height, canvas.width, canvas.height));
      drawSlot(s);
    });
    const cardEl = h('li', { class: on.has(s.id) ? 'sz-card' : 'sz-card is-off' },
      box,
      h('div', { class: 'sz-card__view' }, canvas),
      h('div', { class: 'sz-card__meta' }, h('span', null, `${s.w} × ${s.h}`), h('span', null, ratioLabel(s.w, s.h)), s.maxBytes ? h('span', null, `max ${formatBytes(s.maxBytes)}`) : null,
        h('a', { href: s.source, target: '_blank', rel: 'noopener noreferrer' }, 'Source'), reset),
      s.note ? h('p', { class: 'sz-card__note' }, s.note) : null);
    views.set(s.id, { canvas, card: cardEl, box, reset });
    return cardEl;
  };

  const groups = PLATFORMS.map((p) => {
    const slots = SLOTS.filter((s) => s.platform === p);
    const setAll = (v: boolean) => slots.forEach((s) => { const x = views.get(s.id)!; x.box.input.checked = v; x.card.classList.toggle('is-off', !v); if (v) on.add(s.id); else on.delete(s.id); });
    return h('section', { class: 'sz-group', 'aria-label': p },
      h('div', { class: 'sz-group__head' }, h('h3', null, p),
        button('All', () => { setAll(true); paintCount(); }, 'ghost', { class: 'btn--sm', 'aria-label': `Select all ${p} sizes` }),
        button('None', () => { setAll(false); paintCount(); }, 'ghost', { class: 'btn--sm', 'aria-label': `Select no ${p} sizes` })),
      h('ul', { class: 'sz-grid' }, slots.map(card)));
  });

  const controls = runControls('Export images', async (signal, prog) => {
    if (!full) return;
    ctx.reset();
    const t0 = performance.now();
    const chosen = SLOTS.filter((s) => on.has(s.id));
    const files: File[] = [];
    const lines: { label: string; value: string }[] = [];
    const over: string[] = [];
    try {
      for (let i = 0; i < chosen.length; i++) {
        if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
        const s = chosen[i];
        prog.set(i / chosen.length, `${s.platform}: ${s.slot}`);
        const c = makeCanvas(s.w, s.h);
        const g = ctx2d(c);
        const f = focalOf(s);
        const r = coverRect(full.width, full.height, s.w, s.h, f.x, f.y);
        if (format === 'jpg') { g.fillStyle = '#ffffff'; g.fillRect(0, 0, s.w, s.h); }
        g.drawImage(full, r.sx, r.sy, r.sw, r.sh, 0, 0, s.w, s.h);
        const enc = await encodeUnder(c, format === 'jpg' ? 'image/jpeg' : 'image/png', s.maxBytes);
        c.width = c.height = 1;
        if (!enc.fits) over.push(`${s.platform} ${s.slot}`);
        const file = makeFile(enc.blob, slotFileName(s.id, s.w, s.h, format), enc.blob.type);
        files.push(file);
        lines.push({ label: `${s.platform}, ${s.slot}`, value: `${s.w} × ${s.h}, ${formatBytes(file.size)}` });
      }
      prog.set(1, 'Done');
      const summary = `${plural(files.length, 'image')} ready from ${name}. Download all as one zip, or one at a time.`;
      ctx.emitResult({ files, summary });
      const shown = lines.slice(0, 12);
      if (lines.length > 12) shown.push({ label: `and ${lines.length - 12} more`, value: '' });
      ctx.statement({ title: 'Social sizes statement', lines: shown, total: { label: `${files.length} FILES`, value: formatBytes(files.reduce((a, f) => a + f.size, 0)) }, note: `Sizes from each platform’s help pages, checked ${CHECKED}. ${took(t0)}` });
      if (over.length) ctx.error(`${over.join(', ')} ${over.length === 1 ? 'is' : 'are'} still over the platform’s file size limit. Choose JPG, or use a simpler image.`);
      announce(summary);
    } catch (e) { if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e)); }
  });

  const editor = h('div', { class: 'stack', hidden: true },
    h('div', { class: 'panel stack' },
      h('span', { class: 'label' }, 'Shared focal point'),
      srcWrap,
      h('p', { class: 'muted', style: 'font-size:14px;margin:0' }, 'Every crop centres on this point. Drag inside any preview below to move that one crop on its own.')),
    h('div', { class: 'panel stack' },
      h('div', { class: 'row', style: 'align-items:center;justify-content:space-between' },
        h('div', { class: 'stack', style: 'gap:6px' }, h('span', { class: 'label', 'aria-hidden': 'true' }, 'Format'), segmented('Format', FORMATS, format, (v) => { format = v as 'jpg' | 'png'; })),
        count),
      ...groups,
      h('details', null, h('summary', null, 'Not listed, and why'),
        h('ul', { class: 'sz-missing' }, NOT_LISTED.map((m) => h('li', null, h('strong', null, m.item), `: ${m.why}`))))),
    controls.el);

  const queue = imageQueue({
    ctx, accept: ctx.meta.accepts!, multiple: false, label: 'Drop one image', hint: 'A large photo works best. Nothing is uploaded.',
    onChange: (f) => { if (!f.length) { full?.close(); full = null; prev = null; editor.hidden = true; paintCount(); } },
    onSelect: async (f) => {
      ctx.error(null);
      try {
        const img = await loadBitmap(f);
        full?.close();
        full = img.bitmap; prev = previewCopy(full); name = f.name;
        focal = { x: 0.5, y: 0.5 }; own.clear();
        editor.hidden = false;
        drawSource(); drawAll(); paintCount();
        if (Math.max(full.width, full.height) < 1080) ctx.error(`This image is ${full.width} × ${full.height}. Larger slots will be upscaled and may look soft.`);
        announce(`${f.name} loaded. ${SLOTS.length} crops ready.`);
      } catch (e) { full = null; prev = null; editor.hidden = true; paintCount(); ctx.error(e instanceof Error ? e.message : String(e)); }
    },
  });

  const shared = imageStyles();
  root.append(h('style', null, CSS));
  if (shared) root.append(shared);
  root.append(queue.el, editor);
  paintCount();
  if (ctx.initialFiles.length) queue.add(ctx.initialFiles.slice(0, 1));
  return () => { full?.close(); queue.destroy(); };
}
