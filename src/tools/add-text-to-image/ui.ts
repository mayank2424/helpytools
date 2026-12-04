import type { ToolContext } from '../../kit/types';
import { h, field, select, textarea, checkbox, segmented, announce } from '../../kit/dom';
import { formatBytes, formatDuration, plural } from '../../kit/format';
import { makeFile, renameExt } from '../../kit/files';
import { imageQueue, imageStyles, loadBitmap, valueRange, runControls, isAbort } from '../convert-image/client';
import { freshState, fitLong, FONTS, type FontId, type TextStyle, type TextItem } from '../image-editor/logic';
import { renderEdit, measureLines } from '../image-editor/render';
import { exportEdit, defaultFormat, EXT, type OutKind } from '../image-editor/client';
import { colorChoice, WIDGET_CSS } from '../image-editor/widgets';
import { SPOTS, DEFAULT_STAMP, stampItem, type Stamp } from './logic';

const CSS = `
.at-stage { position: relative; display: grid; place-items: center; padding: 12px; border: 1px solid var(--rule); border-radius: var(--radius); background: repeating-conic-gradient(var(--paper-2) 0% 25%, var(--card) 0% 50%) 50% / 20px 20px; }
.at-stage canvas { display: block; max-width: 100%; max-height: min(60vh, 640px); width: auto; height: auto; touch-action: none; cursor: grab; box-shadow: 0 1px 0 var(--rule), 0 12px 30px rgba(20, 18, 14, 0.16); }
.at-stage canvas:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
.at-spots { display: grid; grid-template-columns: repeat(3, 44px); gap: 6px; }
.at-spot { width: 44px; height: 44px; border-radius: 8px; border: 1.5px solid var(--rule-strong); background: var(--card); cursor: pointer; display: grid; place-items: center; padding: 0; }
.at-spot::after { content: ''; width: 10px; height: 10px; border-radius: 2px; background: var(--rule-strong); }
.at-spot[aria-pressed=true] { border-color: var(--ink); } .at-spot[aria-pressed=true]::after { background: var(--amber); }
.at-spot:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.at .textarea.at-text { min-height: 76px; font: 400 16px/1.4 var(--sans); }
.at-seg .seg { display: flex; } .at-seg .seg button { flex: 1 1 0; padding: 0 8px; min-height: 44px; }
`;
const LABEL: Record<OutKind, string> = { jpeg: 'JPG', png: 'PNG', webp: 'WebP' };

export function mount(root: HTMLElement, ctx: ToolContext) {
  let stamp: Stamp = { ...DEFAULT_STAMP };
  let out: OutKind | 'same' = 'same';
  let quality = 90;
  let cur: { src: HTMLCanvasElement; W: number; H: number; name: string } | null = null;
  let token = 0;

  const canvas = h('canvas', { tabindex: '0', role: 'img', 'aria-label': 'Preview with your text. Drag the text, or use the arrow keys, to move it.' }) as HTMLCanvasElement;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  const stage = h('div', { class: 'at-stage', hidden: true }, canvas);

  const itemFor = (W: number, H: number, mg: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D): TextItem => {
    const probe = stampItem(stamp, W, H, [0]);
    return stampItem(stamp, W, H, measureLines(mg, probe));
  };
  let raf = 0;
  const paint = () => {
    if (raf || !cur) return;
    raf = requestAnimationFrame(async () => {
      raf = 0;
      if (!cur) return;
      const d = fitLong(cur.W, cur.H, 1200);
      if (canvas.width !== d.w || canvas.height !== d.h) { canvas.width = d.w; canvas.height = d.h; }
      const it = itemFor(cur.W, cur.H, g);
      await renderEdit(g, cur.src, { w: cur.W, h: cur.H }, { ...freshState(), items: [it] });
    });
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
      cur = { src, W: img.bitmap.width, H: img.bitmap.height, name: file.name };
      img.bitmap.close();
      const pd = fitLong(cur.W, cur.H, 1200);
      canvas.width = pd.w; canvas.height = pd.h;
      stage.hidden = false; paint();
    } catch (e) {
      if (my !== token) return;
      stage.hidden = true; cur = null;
      ctx.error(e instanceof Error ? e.message : String(e));
    }
  };

  // Drag and keys move the text to a custom spot.
  let dragging = false;
  const toFrac = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return { fx: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), fy: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }; };
  const setSpot = (s: Stamp['spot']) => { stamp = { ...stamp, spot: s }; syncSpots(); paint(); };
  canvas.addEventListener('pointerdown', (e) => { if (!cur || stamp.tiled) return; dragging = true; canvas.setPointerCapture(e.pointerId); setSpot(toFrac(e)); e.preventDefault(); });
  canvas.addEventListener('pointermove', (e) => { if (dragging) setSpot(toFrac(e)); });
  const end = () => { if (dragging) { dragging = false; announce('Text moved.'); } };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('keydown', (e) => {
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key];
    if (!d || !cur || stamp.tiled) return;
    e.preventDefault();
    let fx = 0.5, fy = 0.5;
    if (typeof stamp.spot === 'string') {
      const it = itemFor(cur.W, cur.H, g); fx = it.x / cur.W; fy = it.y / cur.H;
    } else ({ fx, fy } = stamp.spot);
    const k = e.shiftKey ? 0.05 : 0.01;
    setSpot({ fx: Math.min(1, Math.max(0, fx + d[0] * k)), fy: Math.min(1, Math.max(0, fy + d[1] * k)) });
  });

  // Controls
  const set = (p: Partial<Stamp>) => { stamp = { ...stamp, ...p }; paint(); };
  const text = textarea({ class: 'textarea at-text', rows: '2', spellcheck: 'true' });
  text.value = stamp.text;
  text.addEventListener('input', () => set({ text: text.value }));
  const mode = segmented('Layout', [{ value: 'one', label: 'Single' }, { value: 'tile', label: 'Tiled watermark' }], 'one', (v) => { set({ tiled: v === 'tile' }); tileOpts.hidden = v !== 'tile'; placeOpts.hidden = v === 'tile'; });
  const font = select(Object.entries(FONTS).map(([k, f]) => ({ value: k, label: f.label })), stamp.font, (v) => set({ font: v as FontId }));
  const size = valueRange('Size', 1, 30, 0.5, stamp.sizePct, (v) => set({ sizePct: v }), '%', 'Share of the shorter side, so it scales with each image.');
  const color = colorChoice('Colour', stamp.color, (c) => set({ color: c }));
  const style = segmented('Text style', [{ value: 'plain', label: 'Plain' }, { value: 'shadow', label: 'Shadow' }, { value: 'outline', label: 'Outline' }, { value: 'box', label: 'Box' }], stamp.style, (v) => set({ style: v as TextStyle }));
  const bold = checkbox('Bold', stamp.bold, (v) => set({ bold: v }));
  const opacity = valueRange('Opacity', 5, 100, 1, Math.round(stamp.opacity * 100), (v) => set({ opacity: v / 100 }), '%');
  const spotBtns = SPOTS.map((s) => h('button', { type: 'button', class: 'at-spot', 'aria-label': s.label, title: s.label, 'aria-pressed': 'false', onclick: () => setSpot(s.id) }));
  const syncSpots = () => spotBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(stamp.spot === SPOTS[i].id)));
  const margin = valueRange('Margin', 0, 20, 0.5, stamp.marginPct, (v) => set({ marginPct: v }), '%');
  const placeOpts = h('div', { class: 'stack' }, h('div', { class: 'field' }, h('span', { class: 'label', id: 'at-pos' }, 'Position (or drag on the preview)'), h('div', { class: 'at-spots', role: 'group', 'aria-labelledby': 'at-pos' }, spotBtns)), margin);
  const angle = valueRange('Angle', -90, 90, 1, stamp.angle, (v) => set({ angle: v }), '°');
  const gap = valueRange('Spacing', 1, 10, 0.5, stamp.gap, (v) => set({ gap: v }), '×', 'Space between repeats, in multiples of the text size.');
  const tileOpts = h('div', { class: 'grid-2', hidden: true }, angle, gap);
  const fmt = select([{ value: 'same', label: 'Keep format' }, { value: 'jpeg', label: 'JPG' }, { value: 'png', label: 'PNG' }, { value: 'webp', label: 'WebP' }], 'same', (v) => { out = v as OutKind | 'same'; q.hidden = out === 'png'; });
  const q = valueRange('Quality', 1, 100, 1, quality, (v) => (quality = v));
  syncSpots();

  const queue = imageQueue({ ctx, accept: ctx.meta.accepts!, label: 'Drop images to add text to', onChange: (f) => { controls.setEnabled(f.length > 0 && !!stamp.text.trim()); if (!f.length) { stage.hidden = true; cur = null; } }, onSelect: (f) => void show(f) });
  text.addEventListener('input', () => controls.setEnabled(queue.files.length > 0 && !!stamp.text.trim()));

  const controls = runControls('Add text', async (signal, prog) => {
    ctx.reset(); ctx.error(null);
    const files = [...queue.files];
    const t0 = performance.now();
    const outs: File[] = [];
    const bad: string[] = [];
    const mc = document.createElement('canvas').getContext('2d')!;
    for (let i = 0; i < files.length; i++) {
      if (signal.aborted) break;
      const f = files[i];
      const base = i / files.length, span = 1 / files.length;
      prog.set(base, `Working on ${f.name} (${i + 1} of ${files.length})`);
      try {
        const img = await loadBitmap(f, { signal });
        const W = img.bitmap.width, H = img.bitmap.height;
        const kind = out === 'same' ? defaultFormat(f) : out;
        try {
          const res = await exportEdit(img.bitmap, { w: W, h: H }, { ...freshState(), items: [itemFor(W, H, mc)] }, kind, quality, { signal, onProgress: (p) => prog.set(base + p * span) });
          outs.push(makeFile(res.bytes, renameExt(f.name, EXT[kind], '-text'), res.mime));
        } finally { img.bitmap.close(); }
      } catch (e) {
        if (isAbort(e)) return;
        bad.push(e instanceof Error ? e.message : `${f.name} could not be processed.`);
      }
    }
    if (bad.length) ctx.error(bad.length === 1 ? bad[0] : `${plural(bad.length, 'image')} could not be processed. ${bad.slice(0, 2).join(' ')}`);
    if (!outs.length) return;
    const total = outs.reduce((s, f) => s + f.size, 0);
    const summary = `Text added to ${plural(outs.length, 'image')}, ${formatBytes(total)} in total.`;
    ctx.emitResult({ files: outs, summary });
    ctx.statement({
      title: stamp.tiled ? 'Watermark statement' : 'Text statement',
      lines: [
        { label: 'Text', value: stamp.text.length > 28 ? `${stamp.text.slice(0, 27)}…` : stamp.text },
        { label: 'Layout', value: stamp.tiled ? `tiled at ${stamp.angle}°` : typeof stamp.spot === 'string' ? SPOTS.find((s) => s.id === stamp.spot)!.label.toLowerCase() : 'placed by hand' },
        { label: 'Size', value: `${stamp.sizePct}% of the shorter side` },
        { label: 'Opacity', value: `${Math.round(stamp.opacity * 100)}%` },
        ...outs.slice(0, 8).map((f) => ({ label: f.name, value: formatBytes(f.size) })),
      ],
      total: { label: outs.length === 1 ? 'OUTPUT' : `${outs.length} FILES`, value: formatBytes(total) },
      note: `Full resolution, ${out === 'same' ? 'formats kept' : LABEL[out]}. Took ${formatDuration(performance.now() - t0)}.`,
    });
    announce(summary);
  });

  root.append(h('style', null, CSS + WIDGET_CSS), ...[imageStyles()].filter(Boolean) as Node[],
    h('div', { class: 'stack at' }, queue.el, stage,
      h('div', { class: 'panel stack' },
        field('Text', text, 'Several lines are fine.'),
        h('div', { class: 'field at-seg' }, h('span', { class: 'label' }, 'Layout'), mode),
        placeOpts, tileOpts,
        h('div', { class: 'grid-2' }, field('Font', font), size),
        color.el,
        h('div', { class: 'field at-seg' }, h('span', { class: 'label' }, 'Style'), style),
        h('div', { class: 'grid-2' }, opacity, bold),
        h('div', { class: 'grid-2' }, field('Output format', fmt), q)),
      controls.el));
  if (ctx.initialFiles.length) queue.add(ctx.initialFiles);
  return () => { queue.destroy(); token++; };
}
