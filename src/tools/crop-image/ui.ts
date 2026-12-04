import type { ToolContext } from '../../kit/types';
import { h, field, select, input, checkbox, announce } from '../../kit/dom';
import { imageQueue, imageStyles, runControls, runPipeline, finishBatch, loadBitmap, valueRange, isAbort, type Loaded } from '../convert-image/client';
import { FORMAT_INFO, LOSSY, type OutFormat } from '../convert-image/formats';
import type { Op } from '../convert-image/image.worker';
import { ASPECTS, initialBox, moveBox, dragHandle, withRatio, toFractions, round, type Box, type Handle } from './logic';

const CSS = `
.cr-stage { position: relative; display: block; width: fit-content; max-width: 100%; margin: 0 auto; touch-action: none; user-select: none; -webkit-user-select: none; overflow: hidden; border-radius: 6px; background: var(--paper-2); }
.cr-stage canvas { display: block; max-width: 100%; max-height: 62vh; width: auto; height: auto; }
.cr-box { position: absolute; box-shadow: 0 0 0 9999px rgba(20, 18, 14, 0.55); outline: 1.5px solid #fff; cursor: move; }
.cr-box:focus-visible { outline: 3px solid var(--amber); }
.cr-grid { position: absolute; inset: 0; pointer-events: none; }
.cr-grid i { position: absolute; background: rgba(255, 255, 255, 0.5); }
.cr-grid i:nth-child(1) { left: 33.333%; top: 0; bottom: 0; width: 1px; } .cr-grid i:nth-child(2) { left: 66.666%; top: 0; bottom: 0; width: 1px; }
.cr-grid i:nth-child(3) { top: 33.333%; left: 0; right: 0; height: 1px; } .cr-grid i:nth-child(4) { top: 66.666%; left: 0; right: 0; height: 1px; }
.cr-h { position: absolute; width: 30px; height: 30px; margin: -15px 0 0 -15px; display: grid; place-items: center; }
.cr-h::after { content: ''; width: 12px; height: 12px; background: #fff; border: 1.5px solid #1B1A17; border-radius: 2px; }
.cr-h[data-h=n], .cr-h[data-h=s] { cursor: ns-resize; } .cr-h[data-h=e], .cr-h[data-h=w] { cursor: ew-resize; }
.cr-h[data-h=nw], .cr-h[data-h=se] { cursor: nwse-resize; } .cr-h[data-h=ne], .cr-h[data-h=sw] { cursor: nesw-resize; }
@media (pointer: coarse) { .cr-h { width: 44px; height: 44px; margin: -22px 0 0 -22px; } }
.cr-nums { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
@media (max-width: 480px) { .cr-nums { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
`;
const HANDLES: [Handle, number, number][] = [['nw', 0, 0], ['n', 50, 0], ['ne', 100, 0], ['e', 100, 50], ['se', 100, 100], ['s', 50, 100], ['sw', 0, 100], ['w', 0, 50]];

export function mount(root: HTMLElement, ctx: ToolContext) {
  let aspect = ASPECTS[0];
  let out: OutFormat | 'same' = 'same';
  let quality = 90;
  let cur: { file: File; img: Loaded } | null = null;
  let box: Box = { x: 0, y: 0, w: 1, h: 1 };
  let W = 1, H = 1;
  const ratio = () => (aspect.id === 'original' ? W / H : aspect.ratio);

  const canvas = h('canvas', { role: 'img', 'aria-label': 'Image to crop' });
  const boxEl = h('div', { class: 'cr-box', tabindex: '0', role: 'group', 'aria-label': 'Crop area. Arrow keys move it, Shift moves 10 pixels, Alt or Option with arrows resizes.' },
    h('div', { class: 'cr-grid' }, h('i'), h('i'), h('i'), h('i')), HANDLES.map(([k, x, y]) => h('div', { class: 'cr-h', 'data-h': k, 'aria-hidden': 'true', style: `left:${x}%;top:${y}%` })));
  const stage = h('div', { class: 'cr-stage' }, canvas, boxEl);
  const nums = { x: input({ type: 'number', inputmode: 'numeric', min: '0' }), y: input({ type: 'number', inputmode: 'numeric', min: '0' }), w: input({ type: 'number', inputmode: 'numeric', min: '1' }), h: input({ type: 'number', inputmode: 'numeric', min: '1' }) };
  const info = h('p', { class: 'muted mono', style: 'font-size:13px', 'aria-live': 'polite' });
  const editor = h('div', { class: 'panel stack', hidden: true }, stage,
    h('div', { class: 'cr-nums' }, field('X', nums.x), field('Y', nums.y), field('Width', nums.w), field('Height', nums.h)), info);

  const paint = () => {
    boxEl.style.left = `${(box.x / W) * 100}%`; boxEl.style.top = `${(box.y / H) * 100}%`;
    boxEl.style.width = `${(box.w / W) * 100}%`; boxEl.style.height = `${(box.h / H) * 100}%`;
    const r = round(box);
    nums.x.value = String(r.x); nums.y.value = String(r.y); nums.w.value = String(r.w); nums.h.value = String(r.h);
    info.textContent = `Crop ${r.w} × ${r.h} of ${W} × ${H}${aspect.size ? `, saved at ${aspect.size[0]} × ${aspect.size[1]}` : ''}`;
  };
  const setBox = (b: Box) => { box = b; paint(); };

  const show = async (file: File) => {
    ctx.error(null);
    try {
      const img = await loadBitmap(file, { max: 2000 });
      cur?.img.bitmap.close();
      cur = { file, img };
      W = img.fullWidth; H = img.fullHeight;
      const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d')!.drawImage(img.bitmap, 0, 0, canvas.width, canvas.height);
      canvas.setAttribute('aria-label', `${file.name}, ${W} × ${H} pixels`);
      editor.hidden = false;
      setBox(initialBox(W, H, ratio(), aspect.ratio || aspect.id === 'original' ? 1 : 0.9));
    } catch (e) { editor.hidden = true; ctx.error(e instanceof Error ? e.message : String(e)); }
  };

  // Pointer: drag the box, a handle, or draw a new box.
  let drag: { mode: 'move' | Handle; sx: number; sy: number; start: Box } | null = null;
  const toImg = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; };
  stage.addEventListener('pointerdown', (e) => {
    if (!cur) return;
    const p = toImg(e);
    const hEl = (e.target as HTMLElement).closest('.cr-h') as HTMLElement | null;
    if (hEl) drag = { mode: hEl.dataset.h as Handle, sx: p.x, sy: p.y, start: box };
    else if ((e.target as HTMLElement).closest('.cr-box')) drag = { mode: 'move', sx: p.x, sy: p.y, start: box };
    else { const start = { x: p.x, y: p.y, w: 1, h: 1 }; drag = { mode: 'se', sx: p.x, sy: p.y, start }; setBox(start); }
    stage.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const p = toImg(e);
    setBox(drag.mode === 'move' ? moveBox(drag.start, p.x - drag.sx, p.y - drag.sy, W, H) : dragHandle(drag.start, drag.mode, p, ratio(), W, H));
  });
  const end = () => { if (drag) { drag = null; if (box.w < 8 || box.h < 8) setBox(initialBox(W, H, ratio(), 0.8)); } };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  boxEl.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 10 : 1;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return;
    e.preventDefault();
    if (e.altKey) setBox(dragHandle(box, 'se', { x: box.x + box.w + d[0], y: box.y + box.h + d[1] }, ratio(), W, H));
    else setBox(moveBox(box, d[0], d[1], W, H));
  });
  const fromNums = (which: keyof typeof nums) => {
    const v = Math.max(0, Number(nums[which].value) || 0);
    const r = ratio();
    let b = { ...box, [which]: v };
    if (r && which === 'w') b.h = b.w / r;
    if (r && which === 'h') b.w = b.h * r;
    b.w = Math.max(1, Math.min(W, b.w)); b.h = Math.max(1, Math.min(H, b.h));
    if (r) { if (b.w / b.h > r) b.w = b.h * r; else b.h = b.w / r; }
    b = moveBox(b, 0, 0, W, H);
    setBox(b);
  };
  (Object.keys(nums) as (keyof typeof nums)[]).forEach((k) => nums[k].addEventListener('change', () => fromNums(k)));

  const queue = imageQueue({ ctx, accept: ctx.meta.accepts!, label: 'Drop images to crop', onChange: (f) => { controls.setEnabled(f.length > 0); batch.hidden = f.length < 2; batch.querySelector('span')!.textContent = `Apply to all ${f.length} images`; if (!f.length) editor.hidden = true; }, onSelect: (f) => void show(f) });
  const aspectSel = select(ASPECTS.map((a) => ({ value: a.id, label: a.label })), aspect.id, (v) => {
    aspect = ASPECTS.find((a) => a.id === v)!;
    if (cur) setBox(withRatio(box, ratio(), W, H));
    announce(`Ratio ${aspect.label}`);
  });
  const batch = checkbox('Apply to all images', true);
  batch.hidden = true;
  const fmt = select([{ value: 'same', label: 'Keep format' }, ...(['jpeg', 'png', 'webp', 'avif'] as OutFormat[]).map((f) => ({ value: f, label: FORMAT_INFO[f].label }))], 'same', (v) => { out = v as OutFormat; q.hidden = out !== 'same' && !LOSSY.includes(out); });
  const q = valueRange('Quality', 1, 100, 1, quality, (v) => (quality = v));

  const controls = runControls('Crop', async (signal, prog) => {
    if (!cur) return;
    ctx.reset();
    const sel = cur.file;
    const inputs = batch.input.checked && !batch.hidden ? [...queue.files] : [sel];
    const t0 = performance.now();
    const f = toFractions(box, W, H);
    const tail: Op[] = aspect.size ? [{ t: 'resize', spec: { mode: 'exact', width: aspect.size[0], height: aspect.size[1], keepRatio: false } }] : [];
    const mine: Op[] = [{ t: 'crop', ...f }, ...tail];
    const r = ratio();
    const others: Op[] = r ? [{ t: 'cropRatio', ratio: r }, ...tail] : mine;
    try {
      const { results, errors } = await runPipeline(inputs, { ops: others, out, encode: { quality, optimize: true } }, {
        signal, onProgress: (p, l) => prog.set(p, l), opsFor: (_n, i) => (inputs[i] === sel ? mine : undefined),
      });
      finishBatch(ctx, { title: 'Crop statement', results, inputs, errors, files: [], t0, suffix: '-cropped',
        summary: () => `Cropped ${results.filter((x) => x.ok).length} of ${inputs.length}.`,
        lineNote: (x) => `${x.width}×${x.height}` });
    } catch (e) { if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e)); }
  });

  root.append(h('style', null, CSS), ...[imageStyles()].filter(Boolean) as Node[], queue.el,
    h('div', { class: 'panel stack' }, h('div', { class: 'im-opts' }, field('Ratio', aspectSel), field('Output format', fmt), q), batch),
    editor, controls.el);
  if (ctx.initialFiles.length) queue.add(ctx.initialFiles);
  return () => { cur?.img.bitmap.close(); queue.destroy(); };
}
