import type { ToolContext } from '../../kit/types';
import { h, field, select, segmented, button, announce } from '../../kit/dom';
import { formatBytes, formatDuration, plural } from '../../kit/format';
import { makeFile, renameExt } from '../../kit/files';
import { imageQueue, imageStyles, loadBitmap, valueRange, runControls, isAbort } from '../convert-image/client';
import { freshState, fitLong, type Rect, type Pt, type RedactItem, type EditState } from '../image-editor/logic';
import { renderEdit } from '../image-editor/render';
import { exportEdit, defaultFormat, EXT, type OutKind } from '../image-editor/client';
import { dragRect, moveRect, resizeRect, hitRect, bigEnough, coverage } from './logic';

const CSS = `
.bl-stage { position: relative; display: grid; place-items: center; padding: 12px; border: 1px solid var(--rule); border-radius: var(--radius); background: repeating-conic-gradient(var(--paper-2) 0% 25%, var(--card) 0% 50%) 50% / 20px 20px; outline: none; }
.bl-stage:focus-visible { box-shadow: inset 0 0 0 3px var(--focus); }
.bl-frame { position: relative; line-height: 0; max-width: 100%; touch-action: none; user-select: none; -webkit-user-select: none; cursor: crosshair; }
.bl-frame canvas { display: block; max-width: 100%; max-height: min(62vh, 680px); width: auto; height: auto; box-shadow: 0 1px 0 var(--rule), 0 12px 30px rgba(20, 18, 14, 0.16); }
.bl-sel { position: absolute; outline: 1.5px dashed #fff; box-shadow: 0 0 0 1.5px rgba(20, 18, 14, 0.7); pointer-events: none; }
.bl-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.bl-chip { min-height: 44px; padding: 0 12px; border: 1.5px solid var(--rule-strong); border-radius: 8px; background: var(--card); color: var(--ink); font: 500 13px/1 var(--sans); cursor: pointer; }
.bl-chip[aria-pressed=true] { border-color: var(--ink); background: var(--ink); color: var(--on-ink); }
.bl-chip:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.bl-seg .seg { display: flex; } .bl-seg .seg button { flex: 1 1 0; min-height: 44px; }
`;
const LABEL: Record<OutKind, string> = { jpeg: 'JPG', png: 'PNG', webp: 'WebP' };

/** PRESET keys: `mode` ('blur' or 'pixelate'), `strength` (1 to 100). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  const regions = new Map<File, Rect[]>();
  let mode: 'blur' | 'pixelate' = ctx.preset.mode === 'pixelate' ? 'pixelate' : 'blur';
  let strength = typeof ctx.preset.strength === 'number' && ctx.preset.strength >= 1 && ctx.preset.strength <= 100 ? Math.round(ctx.preset.strength) : 50;
  let out: OutKind | 'same' = 'same';
  let quality = 90;
  let cur: { file: File; src: HTMLCanvasElement; W: number; H: number } | null = null;
  let sel = -1;
  let draft: Rect | null = null;
  let token = 0;

  const canvas = h('canvas', { role: 'img', 'aria-label': 'Image preview' }) as HTMLCanvasElement;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  const selEl = h('div', { class: 'bl-sel', hidden: true });
  const frame = h('div', { class: 'bl-frame' }, canvas, selEl);
  const stage = h('div', { class: 'bl-stage', tabindex: '0', role: 'group', 'aria-label': 'Picture. Drag to hide an area. With an area selected, arrow keys move it, Alt or Option with arrows resizes it, Delete removes it.', hidden: true }, frame);
  const chips = h('div', { class: 'bl-chips', role: 'group', 'aria-label': 'Hidden areas' });
  const count = h('p', { class: 'muted', style: 'font-size:13px;margin:0', 'aria-live': 'polite' });

  const rects = () => (cur ? regions.get(cur.file) || [] : []);
  const setRects = (r: Rect[]) => { if (cur) regions.set(cur.file, r); };
  const items = (rs: Rect[]): RedactItem[] => rs.map((rect, i) => ({ kind: 'redact', id: `r${i}`, rect, mode, strength }));
  const stateFor = (rs: Rect[]): EditState => ({ ...freshState(), items: items(rs) });

  let raf = 0;
  const paint = () => {
    if (raf || !cur) return;
    raf = requestAnimationFrame(async () => {
      raf = 0;
      if (!cur) return;
      const d = fitLong(cur.W, cur.H, 1400);
      if (canvas.width !== d.w || canvas.height !== d.h) { canvas.width = d.w; canvas.height = d.h; }
      await renderEdit(g, cur.src, { w: cur.W, h: cur.H }, stateFor(draft ? [...rects(), draft] : rects()));
      const r = draft || rects()[sel];
      selEl.hidden = !r;
      if (r) selEl.setAttribute('style', `left:${(r.x / cur.W) * 100}%;top:${(r.y / cur.H) * 100}%;width:${(r.w / cur.W) * 100}%;height:${(r.h / cur.H) * 100}%`);
    });
  };
  const sync = () => {
    const rs = rects();
    chips.replaceChildren(...rs.map((_, i) => h('button', { type: 'button', class: 'bl-chip', 'aria-pressed': String(i === sel), onclick: () => { sel = i; sync(); paint(); stage.focus(); } }, `Area ${i + 1}`)));
    const total = [...regions.values()].reduce((s, r) => s + r.length, 0);
    count.textContent = cur ? `${plural(rs.length, 'area')} on this image (${coverage(rs, cur.W, cur.H)}% covered), ${plural(total, 'area')} in all.` : '';
    removeBtn.disabled = sel < 0;
    controls.setEnabled(total > 0);
  };
  const show = async (file: File) => {
    const my = ++token;
    try {
      const img = await loadBitmap(file);
      if (my !== token) { img.bitmap.close(); return; }
      const d = fitLong(img.bitmap.width, img.bitmap.height, 2000);
      const src = document.createElement('canvas');
      src.width = d.w; src.height = d.h;
      src.getContext('2d')!.drawImage(img.bitmap, 0, 0, d.w, d.h);
      cur = { file, src, W: img.bitmap.width, H: img.bitmap.height };
      img.bitmap.close();
      canvas.setAttribute('aria-label', `Preview of ${file.name} with hidden areas`);
      const pd = fitLong(cur.W, cur.H, 1400);
      canvas.width = pd.w; canvas.height = pd.h;
      sel = -1; stage.hidden = false; sync(); paint();
    } catch (e) {
      if (my !== token) return;
      cur = null; stage.hidden = true; sync();
      ctx.error(e instanceof Error ? e.message : String(e));
    }
  };

  // Pointer: drag on empty space draws an area; drag on an area moves it.
  let drag: { k: 'new'; a: Pt } | { k: 'move'; i: number; s: Pt; start: Rect } | null = null;
  const toImg = (e: PointerEvent): Pt => { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * cur!.W, y: ((e.clientY - r.top) / r.height) * cur!.H }; };
  frame.addEventListener('pointerdown', (e) => {
    if (!cur || e.button > 0) return;
    const p = toImg(e);
    const i = hitRect(rects(), p);
    drag = i >= 0 ? { k: 'move', i, s: p, start: rects()[i] } : { k: 'new', a: p };
    if (i >= 0) { sel = i; sync(); }
    frame.setPointerCapture(e.pointerId); e.preventDefault(); stage.focus({ preventScroll: true });
  });
  frame.addEventListener('pointermove', (e) => {
    if (!drag || !cur) return;
    const p = toImg(e);
    if (drag.k === 'new') draft = dragRect(drag.a, p, cur.W, cur.H);
    else { const rs = rects().slice(); rs[drag.i] = moveRect(drag.start, p.x - drag.s.x, p.y - drag.s.y, cur.W, cur.H); setRects(rs); }
    paint();
  });
  const end = () => {
    if (!drag || !cur) return;
    if (drag.k === 'new' && draft && bigEnough(draft, cur.W, cur.H)) { setRects([...rects(), draft]); sel = rects().length - 1; announce(`Area ${sel + 1} hidden.`); }
    drag = null; draft = null; sync(); paint();
  };
  frame.addEventListener('pointerup', end); frame.addEventListener('pointercancel', end);
  const removeSel = () => {
    if (sel < 0) return;
    setRects(rects().filter((_, i) => i !== sel)); sel = -1; sync(); paint(); announce('Area removed.');
  };
  stage.addEventListener('keydown', (e) => {
    if (!cur) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && sel >= 0) { e.preventDefault(); removeSel(); return; }
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key];
    if (!d || sel < 0) return;
    e.preventDefault();
    const k = (cur.W / Math.max(1, canvas.getBoundingClientRect().width)) * (e.shiftKey ? 10 : 1);
    const rs = rects().slice();
    rs[sel] = e.altKey ? resizeRect(rs[sel], d[0] * k, d[1] * k, cur.W, cur.H) : moveRect(rs[sel], d[0] * k, d[1] * k, cur.W, cur.H);
    setRects(rs); paint();
  });

  const addArea = () => {
    if (!cur) return;
    const w = cur.W * 0.3, hh = cur.H * 0.3;
    setRects([...rects(), { x: (cur.W - w) / 2, y: (cur.H - hh) / 2, w, h: hh }]);
    sel = rects().length - 1; sync(); paint(); stage.focus();
    announce('Area added in the middle. Arrow keys move it, Alt or Option with arrows resizes it.');
  };
  const removeBtn = button('Remove selected', removeSel, 'ghost', { disabled: true });
  const modeSeg = segmented('Hide with', [{ value: 'blur', label: 'Blur' }, { value: 'pixelate', label: 'Pixelate' }], mode, (v) => { mode = v as typeof mode; paint(); });
  const str = valueRange('Strength', 1, 100, 1, strength, (v) => { strength = v; paint(); }, '', 'Higher hides more. Use 60 or more for small text.');
  const fmt = select([{ value: 'same', label: 'Keep format' }, { value: 'jpeg', label: 'JPG' }, { value: 'png', label: 'PNG' }, { value: 'webp', label: 'WebP' }], 'same', (v) => { out = v as OutKind | 'same'; q.hidden = out === 'png'; });
  const q = valueRange('Quality', 1, 100, 1, quality, (v) => (quality = v));

  const queue = imageQueue({
    ctx, accept: ctx.meta.accepts!, label: 'Drop images to blur parts of',
    onChange: (f) => { for (const k of [...regions.keys()]) if (!f.includes(k)) regions.delete(k); if (!f.length) { cur = null; stage.hidden = true; } sync(); },
    onSelect: (f) => void show(f),
  });

  const controls = runControls('Save images', async (signal, prog) => {
    ctx.reset(); ctx.error(null);
    const todo = queue.files.filter((f) => (regions.get(f) || []).length);
    const skipped = queue.files.length - todo.length;
    const t0 = performance.now();
    const outs: File[] = [];
    const bad: string[] = [];
    let areas = 0;
    for (let i = 0; i < todo.length; i++) {
      const f = todo[i];
      const base = i / todo.length, span = 1 / todo.length;
      prog.set(base, `Working on ${f.name} (${i + 1} of ${todo.length})`);
      try {
        const img = await loadBitmap(f, { signal });
        const rs = regions.get(f)!;
        const kind = out === 'same' ? defaultFormat(f) : out;
        try {
          const res = await exportEdit(img.bitmap, { w: img.bitmap.width, h: img.bitmap.height }, stateFor(rs), kind, quality, { signal, onProgress: (p) => prog.set(base + p * span) });
          outs.push(makeFile(res.bytes, renameExt(f.name, EXT[kind], '-blurred'), res.mime));
          areas += rs.length;
        } finally { img.bitmap.close(); }
      } catch (e) {
        if (isAbort(e)) return;
        bad.push(e instanceof Error ? e.message : `${f.name} could not be processed.`);
      }
    }
    if (bad.length) ctx.error(bad.length === 1 ? bad[0] : `${plural(bad.length, 'image')} could not be processed. ${bad.slice(0, 2).join(' ')}`);
    if (!outs.length) return;
    const total = outs.reduce((s, f) => s + f.size, 0);
    const summary = `${plural(areas, 'area')} hidden in ${plural(outs.length, 'image')}.`;
    ctx.emitResult({ files: outs, summary });
    ctx.statement({
      title: 'Redaction statement',
      lines: [
        { label: 'Method', value: `${mode === 'blur' ? 'blur' : 'pixelate'}, strength ${strength}` },
        { label: 'Areas hidden', value: String(areas) },
        ...(skipped ? [{ label: 'Left out', value: `${plural(skipped, 'image')} with no areas` }] : []),
        ...outs.slice(0, 8).map((f) => ({ label: f.name, value: formatBytes(f.size) })),
      ],
      total: { label: outs.length === 1 ? 'OUTPUT' : `${outs.length} FILES`, value: formatBytes(total) },
      note: `The original pixels of each area are not in the files. ${out === 'same' ? 'Formats kept' : LABEL[out]}. Took ${formatDuration(performance.now() - t0)}.`,
    });
    announce(summary);
  });

  root.append(h('style', null, CSS), ...[imageStyles()].filter(Boolean) as Node[],
    h('div', { class: 'stack' }, queue.el, stage,
      h('div', { class: 'panel stack' },
        h('div', { class: 'row' }, button('Add area', addArea, 'ghost'), removeBtn), chips, count,
        h('div', { class: 'grid-2' }, h('div', { class: 'field bl-seg' }, h('span', { class: 'label' }, 'Hide with'), modeSeg), str),
        h('div', { class: 'grid-2' }, field('Output format', fmt), q)),
      controls.el));
  sync();
  if (ctx.initialFiles.length) queue.add(ctx.initialFiles);
  return () => { queue.destroy(); token++; };
}
