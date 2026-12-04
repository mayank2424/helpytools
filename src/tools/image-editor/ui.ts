import type { ToolContext } from '../../kit/types';
import { h, field, select, input, textarea, checkbox, segmented, button, announce, loader, dropZone } from '../../kit/dom';
import { formatBytes, formatDuration } from '../../kit/format';
import { makeFile, renameExt } from '../../kit/files';
import { loadBitmap, valueRange, runControls, isAbort } from '../convert-image/client';
import { ASPECTS, initialBox, moveBox, dragHandle, withRatio, type Handle } from '../crop-image/logic';
import {
  freshState, clone, historyOf, record, undo as undoH, redo as redoH, orientedSize, cropOf, outputSize, fitLong,
  rotateState, flipState, resizeForCrop, textBox, itemBounds, rectContains, simplify, newId, clamp, describeEdits,
  FILTERS, FONTS, NO_ADJUST, type EditState, type History, type Item, type Pt, type Rect, type Size, type TextItem,
  type RedactItem, type Adjust, type FontId, type TextStyle, type FilterId,
} from './logic';
import { renderEdit, measureLines } from './render';
import { exportEdit, defaultFormat, EXT, type OutKind } from './client';
import { colorChoice, typingTarget, WIDGET_CSS } from './widgets';

type Tab = 'crop' | 'rotate' | 'adjust' | 'filters' | 'text' | 'draw' | 'blur' | 'resize';
const TABS: { id: Tab; label: string; hint: string }[] = [
  { id: 'crop', label: 'Crop', hint: 'Drag the box or its corners, or drag on the picture for a new box. With the picture focused, arrow keys move the box and Alt or Option with arrows resizes it.' },
  { id: 'rotate', label: 'Rotate', hint: 'Turn, flip or straighten. Straightening zooms in just enough to hide the corners.' },
  { id: 'adjust', label: 'Adjust', hint: 'Every slider works from the original, so you can change it again later.' },
  { id: 'filters', label: 'Filters', hint: 'A filter goes under your adjustments. Lower the strength for a lighter touch.' },
  { id: 'text', label: 'Text', hint: 'Drag text to place it, or tap the picture to move the selected text there. With the picture focused, arrow keys move it.' },
  { id: 'draw', label: 'Draw', hint: 'Drag on the picture to draw. Undo removes the last mark.' },
  { id: 'blur', label: 'Blur', hint: 'Drag over a face, name or plate to hide it. Drag an area to move it; Delete removes the selected area.' },
  { id: 'resize', label: 'Resize', hint: 'Leave it at full size to keep every pixel of the crop.' },
];
const POINTER_TABS: Tab[] = ['crop', 'text', 'draw', 'blur'];
const HANDLES: [Handle, number, number][] = [['nw', 0, 0], ['n', 50, 0], ['ne', 100, 0], ['e', 100, 50], ['se', 100, 100], ['s', 50, 100], ['sw', 0, 100], ['w', 0, 50]];
const PREVIEW_SRC = 2048;
const PREVIEW = 1400;
const LABEL: Record<OutKind, string> = { jpeg: 'JPG', png: 'PNG', webp: 'WebP' };
const ADJ: { k: keyof Adjust; label: string; min: number }[] = [
  { k: 'exposure', label: 'Exposure', min: -100 }, { k: 'brightness', label: 'Brightness', min: -100 }, { k: 'contrast', label: 'Contrast', min: -100 },
  { k: 'saturation', label: 'Saturation', min: -100 }, { k: 'warmth', label: 'Warmth', min: -100 }, { k: 'sharpen', label: 'Sharpen', min: 0 },
];

const CSS = `
.ie { display: flex; flex-direction: column; gap: 16px; }
.ie-bar { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; justify-content: space-between; }
.ie-bar__info { font: 400 13px/1.35 var(--mono); color: var(--muted); min-width: 0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ie-bar__acts { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; max-width: 100%; padding: 2px; }
.ie-bar__acts::-webkit-scrollbar { display: none; }
.ie-bar .btn { padding: 0 14px; flex: none; }
@media (max-width: 560px) { .ie-bar .btn { padding: 0 11px; font-size: 14px; } }
.ie-main { display: grid; gap: 16px; min-width: 0; }
@media (min-width: 960px) { .ie-main { grid-template-columns: minmax(0, 1fr) 340px; align-items: start; } .ie-side { position: sticky; top: 16px; } .ie .ie-tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); overflow: visible; } .ie .ie-tab { padding: 0 4px; } }
.ie-stagewrap { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.ie-stage { position: relative; display: grid; place-items: center; min-height: 220px; padding: 14px; border: 1px solid var(--rule); border-radius: var(--radius); background: repeating-conic-gradient(var(--paper-2) 0% 25%, var(--card) 0% 50%) 50% / 20px 20px; outline: none; overflow: hidden; }
.ie-stage:focus-visible { box-shadow: inset 0 0 0 3px var(--focus); }
@media (max-width: 560px) { .ie-stage { padding: 8px; min-height: 180px; } }
.ie-frame { position: relative; line-height: 0; max-width: 100%; user-select: none; -webkit-user-select: none; }
.ie-stage.is-touch .ie-frame { touch-action: none; }
.ie-stage.is-draw .ie-frame { cursor: crosshair; }
.ie-canvas { display: block; max-width: 100%; max-height: min(64vh, 720px); width: auto; height: auto; box-shadow: 0 1px 0 var(--rule), 0 14px 36px rgba(20, 18, 14, 0.18); }
.ie-layer { position: absolute; inset: 0; pointer-events: none; }
.ie-box { position: absolute; pointer-events: auto; box-shadow: 0 0 0 9999px rgba(20, 18, 14, 0.55); outline: 1.5px solid #fff; cursor: move; }
.ie-grid { position: absolute; inset: 0; }
.ie-grid i { position: absolute; background: rgba(255, 255, 255, 0.45); }
.ie-grid i:nth-child(1) { left: 33.333%; top: 0; bottom: 0; width: 1px; } .ie-grid i:nth-child(2) { left: 66.666%; top: 0; bottom: 0; width: 1px; }
.ie-grid i:nth-child(3) { top: 33.333%; left: 0; right: 0; height: 1px; } .ie-grid i:nth-child(4) { top: 66.666%; left: 0; right: 0; height: 1px; }
.ie-h { position: absolute; width: 30px; height: 30px; margin: -15px 0 0 -15px; display: grid; place-items: center; }
.ie-h::after { content: ''; width: 12px; height: 12px; background: #fff; border: 1.5px solid #1B1A17; border-radius: 2px; }
.ie-h[data-h=n], .ie-h[data-h=s] { cursor: ns-resize; } .ie-h[data-h=e], .ie-h[data-h=w] { cursor: ew-resize; }
.ie-h[data-h=nw], .ie-h[data-h=se] { cursor: nwse-resize; } .ie-h[data-h=ne], .ie-h[data-h=sw] { cursor: nesw-resize; }
@media (pointer: coarse) { .ie-h { width: 44px; height: 44px; margin: -22px 0 0 -22px; } }
.ie-sel { position: absolute; outline: 1.5px dashed #fff; box-shadow: 0 0 0 1.5px rgba(20, 18, 14, 0.7); border-radius: 2px; }
.ie-tag { position: absolute; left: 10px; top: 10px; font: 600 11px/1 var(--mono); letter-spacing: 0.08em; text-transform: uppercase; padding: 6px 8px; border-radius: 4px; background: var(--ink); color: var(--on-ink); }
.ie-hint { font-size: 13px; line-height: 1.45; color: var(--muted); margin: 0; }
.ie-side { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.ie-tools { padding: 0; overflow: hidden; }
.ie-tabs { display: flex; overflow-x: auto; scrollbar-width: none; border-bottom: 1px solid var(--rule); padding: 0 6px; scroll-snap-type: x proximity; }
.ie-tabs::-webkit-scrollbar { display: none; }
.ie-tab { flex: none; scroll-snap-align: start; min-height: 46px; padding: 0 12px; border: 0; border-bottom: 2px solid transparent; margin-bottom: -1px; background: transparent; color: var(--muted); font: 500 12.5px/1 var(--mono); letter-spacing: 0.06em; text-transform: uppercase; cursor: pointer; }
.ie-tab:hover { color: var(--ink); }
.ie-tab[aria-selected=true] { color: var(--ink); border-bottom-color: var(--amber); }
.ie-tab:focus-visible { outline: 2px solid var(--focus); outline-offset: -4px; border-radius: 6px; }
.ie-panel { display: flex; flex-direction: column; gap: 16px; padding: 18px; }
@media (max-width: 560px) { .ie-panel { padding: 16px; } }
.ie-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.ie-2 .btn { padding: 0 10px; }
.ie-filters { display: grid; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 8px; }
.ie-filter { display: flex; flex-direction: column; align-items: stretch; gap: 6px; padding: 6px; border: 1.5px solid var(--rule); border-radius: 8px; background: var(--card); cursor: pointer; font: 500 12px/1.2 var(--sans); color: var(--ink); text-align: center; min-width: 0; }
.ie-filter:hover { border-color: var(--rule-strong); }
.ie-filter[aria-pressed=true] { border-color: var(--ink); box-shadow: 0 2px 0 var(--ink); }
.ie-filter:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.ie-filter canvas { width: 100%; height: auto; aspect-ratio: 1; border-radius: 4px; display: block; background: var(--paper-2); }
.ie-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.ie-chip { min-height: 44px; max-width: 100%; padding: 0 12px; border: 1.5px solid var(--rule-strong); border-radius: 8px; background: var(--card); color: var(--ink); font: 500 13px/1 var(--sans); cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ie-chip[aria-pressed=true] { border-color: var(--ink); background: var(--ink); color: var(--on-ink); }
.ie-chip:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.ie-sub { display: flex; flex-direction: column; gap: 14px; padding-top: 14px; border-top: 1px solid var(--rule); }
.ie .textarea.ie-text { min-height: 76px; font: 400 16px/1.4 var(--sans); }
.ie-out { font: 400 13px/1.4 var(--mono); color: var(--muted); margin: 0; }
.ie-out strong { color: var(--ink); font-weight: 600; }
.ie-seg .seg { display: flex; } .ie-seg .seg button { flex: 1 1 0; padding: 0 8px; min-height: 44px; }
.ie-load { display: grid; place-items: center; min-height: 260px; }
`;

/** PRESET keys: `filter` (a FILTERS id other than none, opens the Filters tab with it picked), `sharpen` (1 to 100, opens the Adjust tab with that sharpen). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  const preFilter = FILTERS.find((f) => f.id !== 'none' && f.id === ctx.preset.filter)?.id ?? null;
  const preSharpen = typeof ctx.preset.sharpen === 'number' && ctx.preset.sharpen >= 1 && ctx.preset.sharpen <= 100 ? Math.round(ctx.preset.sharpen) : 0;
  let file: File | null = null;
  let full: ImageBitmap | null = null;
  let size: Size = { w: 1, h: 1 };
  let src: HTMLCanvasElement | null = null;
  let st: EditState = freshState();
  let hist: History = historyOf(st);
  let tab: Tab = preFilter ? 'filters' : preSharpen ? 'adjust' : 'crop';
  let sel: string | null = null;
  let comparing = false;
  let fmt: OutKind = 'jpeg';
  let quality = 90;
  let aspectId = 'free';
  let extra: Item | null = null;
  let lockRatio = true;
  const draw = { tool: 'pen' as 'pen' | 'arrow' | 'rect' | 'highlight', color: '#D7392B', level: 4 };
  const blurOpts = { mode: 'blur' as 'blur' | 'pixelate', strength: 50 };
  let textDefaults: Pick<TextItem, 'color' | 'font' | 'bold' | 'style' | 'opacity'> = { color: '#FFFFFF', font: 'sans', bold: true, style: 'shadow', opacity: 1 };

  const oSize = () => orientedSize(size, st.quarter);
  const longSide = () => Math.max(size.w, size.h);
  const view = (): Rect => (tab === 'crop' ? { x: 0, y: 0, ...oSize() } : cropOf(st, size));
  const aspect = () => ASPECTS.find((a) => a.id === aspectId) || ASPECTS[0];
  const ratio = () => { const a = aspect(); const o = oSize(); return a.id === 'original' ? o.w / o.h : a.ratio; };
  const selected = () => st.items.find((i) => i.id === sel) || null;

  // History -----------------------------------------------------------------------------------------
  const commit = () => { hist = record(hist, st); bar.sync(); };
  let keyCommit: ReturnType<typeof setTimeout> | undefined;
  const commitSoon = () => { clearTimeout(keyCommit); keyCommit = setTimeout(commit, 450); };
  const restore = (hh: History) => {
    clearTimeout(keyCommit);
    hist = hh; st = clone(hist.present);
    if (sel && !selected()) sel = null;
    syncAll(); schedule();
  };
  const doUndo = () => { if (hist.past.length) { commit(); restore(undoH(hist)); announce('Undone'); } };
  const doRedo = () => { if (hist.future.length) { restore(redoH(hist)); announce('Redone'); } };

  // Stage --------------------------------------------------------------------------------------------
  const canvas = h('canvas', { class: 'ie-canvas', role: 'img', 'aria-label': 'Picture being edited' }) as HTMLCanvasElement;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  const box = h('div', { class: 'ie-box', hidden: true }, h('div', { class: 'ie-grid' }, h('i'), h('i'), h('i'), h('i')),
    HANDLES.map(([k, x, y]) => h('div', { class: 'ie-h', 'data-h': k, style: `left:${x}%;top:${y}%` })));
  const selEl = h('div', { class: 'ie-sel', hidden: true });
  const tag = h('span', { class: 'ie-tag', hidden: true }, 'Before');
  const layer = h('div', { class: 'ie-layer', 'aria-hidden': 'true' }, box, selEl);
  const frame = h('div', { class: 'ie-frame' }, canvas, layer);
  const stage = h('div', { class: 'ie-stage', tabindex: '0', role: 'group', 'aria-label': 'Picture', 'aria-describedby': '' }, frame, tag);
  const hint = h('p', { class: 'ie-hint', id: `ie-hint-${Math.random().toString(36).slice(2, 7)}` });
  stage.setAttribute('aria-describedby', hint.id);

  let raf = 0, busy = false, again = false;
  const schedule = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; void paint(); }); };
  async function paint() {
    if (!src) return;
    if (busy) { again = true; return; }
    busy = true;
    try {
      if (comparing) {
        const d = fitLong(size.w, size.h, PREVIEW);
        if (canvas.width !== d.w || canvas.height !== d.h) { canvas.width = d.w; canvas.height = d.h; }
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, d.w, d.h); g.imageSmoothingQuality = 'high';
        g.drawImage(src, 0, 0, d.w, d.h);
      } else {
        const v = view();
        const out = tab === 'crop' ? { w: v.w, h: v.h } : outputSize(st, size);
        const d = fitLong(out.w, out.h, PREVIEW);
        if (canvas.width !== d.w || canvas.height !== d.h) { canvas.width = d.w; canvas.height = d.h; }
        await renderEdit(g, src, size, st, { view: v, extra });
      }
      paintLayer();
    } finally {
      busy = false;
      if (again) { again = false; schedule(); }
    }
  }
  const pct = (r: Rect, v: Rect) => `left:${((r.x - v.x) / v.w) * 100}%;top:${((r.y - v.y) / v.h) * 100}%;width:${(r.w / v.w) * 100}%;height:${(r.h / v.h) * 100}%`;
  function paintLayer() {
    tag.hidden = !comparing;
    const v = view();
    box.hidden = comparing || tab !== 'crop';
    if (!box.hidden) box.setAttribute('style', pct(cropOf(st, size), v));
    const it = selected();
    const show = !comparing && it && ((tab === 'text' && it.kind === 'text') || (tab === 'blur' && it.kind === 'redact'));
    selEl.hidden = !show;
    if (show && it) selEl.setAttribute('style', pct(boundsOf(it), v));
  }
  const boundsOf = (it: Item): Rect => (it.kind === 'text' ? textBox(it, measureLines(g, it)) : itemBounds(it));

  // Pointer ------------------------------------------------------------------------------------------
  type Drag =
    | { k: 'crop'; mode: 'move' | Handle; s: Pt; start: Rect }
    | { k: 'move'; id: string; s: Pt; start: Item }
    | { k: 'draw' }
    | { k: 'area'; a: Pt };
  let drag: Drag | null = null;
  const toO = (e: PointerEvent): Pt => {
    const r = canvas.getBoundingClientRect(), v = view();
    return { x: v.x + ((e.clientX - r.left) / r.width) * v.w, y: v.y + ((e.clientY - r.top) / r.height) * v.h };
  };
  const hitItem = (p: Pt, kind: 'text' | 'redact') => {
    for (let i = st.items.length - 1; i >= 0; i--) {
      const it = st.items[i];
      if (it.kind === kind && rectContains(boundsOf(it), p, 4)) return it;
    }
    return null;
  };
  const moved = (it: Item, dx: number, dy: number): Item => {
    if (it.kind === 'text') return { ...it, x: it.x + dx, y: it.y + dy };
    if (it.kind === 'redact') {
      const o = oSize();
      return { ...it, rect: { ...it.rect, x: clamp(it.rect.x + dx, -it.rect.w / 2, o.w - it.rect.w / 2), y: clamp(it.rect.y + dy, -it.rect.h / 2, o.h - it.rect.h / 2) } };
    }
    return it;
  };
  const replaceItem = (it: Item) => { st = { ...st, items: st.items.map((x) => (x.id === it.id ? it : x)) }; };
  const setCrop = (r: Rect) => {
    const o = oSize();
    const whole = r.x <= 0.5 && r.y <= 0.5 && r.w >= o.w - 1 && r.h >= o.h - 1;
    const crop = whole ? null : { x: Math.round(r.x), y: Math.round(r.y), w: Math.max(1, Math.round(r.w)), h: Math.max(1, Math.round(r.h)) };
    st = { ...st, crop, resize: aspect().size ? st.resize : resizeForCrop(st.resize, crop || { x: 0, y: 0, ...o }, lockRatio) };
    resizePanel.sync();
  };
  const lineWidth = () => Math.max(1, Math.round((draw.level * longSide()) / 600));

  frame.addEventListener('pointerdown', (e) => {
    if (!src || comparing || !POINTER_TABS.includes(tab) || e.button > 0) return;
    const p = toO(e);
    const o = oSize();
    if (tab === 'crop') {
      const hEl = (e.target as HTMLElement).closest('.ie-h') as HTMLElement | null;
      const c = cropOf(st, size);
      if (hEl) drag = { k: 'crop', mode: hEl.dataset.h as Handle, s: p, start: c };
      else if ((e.target as HTMLElement).closest('.ie-box')) drag = { k: 'crop', mode: 'move', s: p, start: c };
      else { const start = { x: clamp(p.x, 0, o.w), y: clamp(p.y, 0, o.h), w: 1, h: 1 }; drag = { k: 'crop', mode: 'se', s: p, start }; }
    } else if (tab === 'text') {
      let it = hitItem(p, 'text') as TextItem | null;
      if (!it) {
        const cur = selected();
        if (cur && cur.kind === 'text') { it = { ...cur, x: p.x, y: p.y }; replaceItem(it); }
        else { it = newText(p); st = { ...st, items: [...st.items, it] }; }
      }
      sel = it.id; drag = { k: 'move', id: it.id, s: p, start: it };
      textPanel.sync();
    } else if (tab === 'draw') {
      const base = { id: newId('d'), color: draw.color, width: draw.tool === 'highlight' ? lineWidth() * 4 : lineWidth() };
      extra = draw.tool === 'pen' || draw.tool === 'highlight' ? { kind: draw.tool, points: [p], ...base } : { kind: draw.tool, a: p, b: p, ...base };
      drag = { k: 'draw' };
    } else if (tab === 'blur') {
      const it = hitItem(p, 'redact');
      if (it) { sel = it.id; drag = { k: 'move', id: it.id, s: p, start: it }; blurPanel.sync(); }
      else drag = { k: 'area', a: p };
    }
    frame.setPointerCapture(e.pointerId);
    e.preventDefault();
    stage.focus({ preventScroll: true });
    schedule();
  });
  frame.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const p = toO(e);
    const o = oSize();
    if (drag.k === 'crop') setCrop(drag.mode === 'move' ? moveBox(drag.start, p.x - drag.s.x, p.y - drag.s.y, o.w, o.h) : dragHandle(drag.start, drag.mode, p, ratio(), o.w, o.h));
    else if (drag.k === 'move') replaceItem(moved(drag.start, p.x - drag.s.x, p.y - drag.s.y));
    else if (drag.k === 'draw' && extra) {
      if (extra.kind === 'pen' || extra.kind === 'highlight') extra = { ...extra, points: [...extra.points, p] };
      else if (extra.kind === 'arrow' || extra.kind === 'rect') extra = { ...extra, b: p };
    } else if (drag.k === 'area') {
      const a = drag.a;
      extra = { kind: 'redact', id: 'new', rect: { x: Math.min(a.x, p.x), y: Math.min(a.y, p.y), w: Math.abs(p.x - a.x), h: Math.abs(p.y - a.y) }, mode: blurOpts.mode, strength: blurOpts.strength };
    }
    schedule();
  });
  const endDrag = () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    const tiny = Math.max(4, longSide() / 200);
    if (d.k === 'crop') {
      const c = cropOf(st, size);
      if (c.w < 8 || c.h < 8) setCrop(initialBox(oSize().w, oSize().h, ratio(), 0.8));
      resizePanel.sync();
    } else if (d.k === 'draw' && extra) {
      let it = extra;
      if (it.kind === 'pen' || it.kind === 'highlight') it = { ...it, points: simplify(it.points, Math.max(1, it.width / 4)) };
      const keep = it.kind === 'pen' || it.kind === 'highlight' || ((it.kind === 'arrow' || it.kind === 'rect') && Math.hypot(it.b.x - it.a.x, it.b.y - it.a.y) > tiny);
      if (keep) st = { ...st, items: [...st.items, it] };
      extra = null;
    } else if (d.k === 'area' && extra && extra.kind === 'redact') {
      if (extra.rect.w > tiny && extra.rect.h > tiny) {
        const it: RedactItem = { ...extra, id: newId('r') };
        st = { ...st, items: [...st.items, it] }; sel = it.id;
        announce('Area hidden.');
      }
      extra = null;
      blurPanel.sync();
    }
    commit(); schedule();
  };
  frame.addEventListener('pointerup', endDrag);
  frame.addEventListener('pointercancel', endDrag);

  stage.addEventListener('keydown', (e) => {
    if (!src || comparing) return;
    const it = selected();
    if ((e.key === 'Delete' || e.key === 'Backspace') && it && (tab === 'text' || tab === 'blur')) {
      e.preventDefault(); removeItem(it.id); return;
    }
    if (e.key === 'Escape' && sel) { sel = null; syncAll(); schedule(); return; }
    const dir = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key];
    if (!dir) return;
    const r = canvas.getBoundingClientRect();
    const k = (view().w / Math.max(1, r.width)) * (e.shiftKey ? 10 : 1);
    const dx = dir[0] * k, dy = dir[1] * k;
    const o = oSize();
    if (tab === 'crop') {
      const c = cropOf(st, size);
      setCrop(e.altKey ? dragHandle(c, 'se', { x: c.x + c.w + dx, y: c.y + c.h + dy }, ratio(), o.w, o.h) : moveBox(c, dx, dy, o.w, o.h));
    } else if (it && ((tab === 'text' && it.kind === 'text') || (tab === 'blur' && it.kind === 'redact'))) {
      if (e.altKey && it.kind === 'redact') replaceItem({ ...it, rect: { ...it.rect, w: Math.max(4, it.rect.w + dx), h: Math.max(4, it.rect.h + dy) } });
      else replaceItem(moved(it, dx, dy));
    } else return;
    e.preventDefault(); schedule(); commitSoon();
  });

  // Top bar -----------------------------------------------------------------------------------------
  const info = h('span', { class: 'ie-bar__info' });
  const undoBtn = button('Undo', doUndo, 'ghost', { 'aria-keyshortcuts': 'Control+Z Meta+Z' });
  const redoBtn = button('Redo', doRedo, 'ghost', { 'aria-keyshortcuts': 'Control+Shift+Z Meta+Shift+Z Control+Y' });
  const cmpBtn = button('Before', () => { comparing = !comparing; cmpBtn.setAttribute('aria-pressed', String(comparing)); announce(comparing ? 'Showing the original' : 'Showing your edit'); schedule(); }, 'ghost', { 'aria-pressed': 'false' });
  const resetBtn = button('Reset', () => { st = freshState(); sel = null; aspectId = 'free'; commit(); syncAll(); schedule(); announce('All edits cleared. Undo brings them back.'); }, 'ghost');
  const openBtn = button('Open another', () => drop.input.click(), 'ghost');
  const bar = {
    el: h('div', { class: 'ie-bar' }, info, h('div', { class: 'ie-bar__acts', role: 'toolbar', 'aria-label': 'Edit history and file' }, undoBtn, redoBtn, cmpBtn, resetBtn, openBtn)),
    sync() { undoBtn.disabled = !hist.past.length && JSON.stringify(st) === JSON.stringify(hist.present); redoBtn.disabled = !hist.future.length; },
  };

  // Tabs ---------------------------------------------------------------------------------------------
  const tabBtns = new Map<Tab, HTMLButtonElement>();
  const panels = new Map<Tab, HTMLElement>();
  const tablist = h('div', { class: 'ie-tabs', role: 'tablist', 'aria-label': 'Editing tools' });
  for (const t of TABS) {
    const b = h('button', { type: 'button', class: 'ie-tab', role: 'tab', id: `ie-tab-${t.id}`, 'aria-controls': `ie-panel-${t.id}`, 'aria-selected': 'false', tabindex: '-1', onclick: () => setTab(t.id) }, t.label);
    tabBtns.set(t.id, b); tablist.appendChild(b);
  }
  tablist.addEventListener('keydown', (e) => {
    const i = TABS.findIndex((t) => t.id === tab);
    const j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : null;
    if (j === null) return;
    e.preventDefault();
    const n = TABS[(j + TABS.length) % TABS.length].id;
    setTab(n); tabBtns.get(n)!.focus();
  });
  function setTab(t: Tab) {
    if (drag) return;
    tab = t;
    for (const [k, b] of tabBtns) { b.setAttribute('aria-selected', String(k === t)); b.tabIndex = k === t ? 0 : -1; }
    for (const [k, p] of panels) p.hidden = k !== t;
    tabBtns.get(t)!.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const meta = TABS.find((x) => x.id === t)!;
    hint.textContent = meta.hint;
    stage.classList.toggle('is-touch', POINTER_TABS.includes(t));
    stage.classList.toggle('is-draw', t === 'draw' || t === 'blur');
    stage.setAttribute('aria-label', `Picture, ${meta.label.toLowerCase()} tool`);
    schedule();
  }
  const panel = (t: Tab, ...kids: (Node | null)[]) => {
    const p = h('div', { class: 'ie-panel', role: 'tabpanel', id: `ie-panel-${t}`, 'aria-labelledby': `ie-tab-${t}`, hidden: true }, ...kids);
    panels.set(t, p); return p;
  };

  // Crop panel
  const aspectSel = select(ASPECTS.map((a) => ({ value: a.id, label: a.label })), aspectId, (v) => {
    const prev = aspect();
    aspectId = v;
    const o = oSize(), a = aspect();
    const c = cropOf(st, size);
    setCrop(a.ratio || a.id === 'original' ? withRatio(c, ratio(), o.w, o.h) : c);
    if (a.size) st = { ...st, resize: { w: a.size[0], h: a.size[1] } };
    else if (prev.size) st = { ...st, resize: null };
    commit(); resizePanel.sync(); schedule();
    announce(`Ratio ${a.label}`);
  });
  const cropOut = h('p', { class: 'ie-out', 'aria-live': 'polite' });
  panel('crop', field('Aspect ratio', aspectSel, 'Social sizes also set the export to exactly that many pixels.'),
    h('div', { class: 'ie-2' }, button('Reset crop', () => { aspectId = 'free'; aspectSel.value = 'free'; setCrop({ x: 0, y: 0, ...oSize() }); if (aspect().size) st = { ...st, resize: null }; commit(); schedule(); }, 'ghost'),
      button('Done', () => setTab('adjust'), '')), cropOut);

  // Rotate panel
  const straight = valueRange('Straighten', -45, 45, 0.5, 0, (v) => { st = { ...st, straighten: v }; schedule(); }, '°');
  straight.input.addEventListener('change', commit);
  const geo = (f: (s: EditState) => EditState, msg: string) => () => { st = f(st); commit(); syncAll(); schedule(); announce(msg); };
  panel('rotate',
    h('div', { class: 'ie-2' },
      button('Rotate left', geo((s) => rotateState(s, size, -1), 'Turned left'), 'ghost'),
      button('Rotate right', geo((s) => rotateState(s, size, 1), 'Turned right'), 'ghost'),
      button('Flip horizontal', geo((s) => flipState(s, size, 'h'), 'Flipped left to right'), 'ghost'),
      button('Flip vertical', geo((s) => flipState(s, size, 'v'), 'Flipped top to bottom'), 'ghost')),
    straight,
    button('Level (0°)', () => { st = { ...st, straighten: 0 }; straight.set(0); commit(); schedule(); }, 'ghost'));

  // Adjust panel
  const sliders = ADJ.map((a) => {
    const r = valueRange(a.label, a.min, 100, 1, 0, (v) => { st = { ...st, adjust: { ...st.adjust, [a.k]: v } }; schedule(); });
    r.input.addEventListener('change', commit);
    r.input.addEventListener('dblclick', () => { st = { ...st, adjust: { ...st.adjust, [a.k]: 0 } }; r.set(0); commit(); schedule(); });
    return { ...a, r };
  });
  panel('adjust', ...sliders.map((s) => s.r), button('Reset adjustments', () => { st = { ...st, adjust: { ...NO_ADJUST } }; commit(); syncAll(); schedule(); }, 'ghost'));

  // Filters panel
  const filterBtns = FILTERS.map((f) => {
    const c = h('canvas', { width: '96', height: '96', 'aria-hidden': 'true' }) as HTMLCanvasElement;
    const b = h('button', { type: 'button', class: 'ie-filter', 'aria-pressed': 'false', onclick: () => { st = { ...st, filter: f.id }; commit(); syncAll(); schedule(); announce(`Filter ${f.label}`); } }, c, f.label);
    return { f, b, c };
  });
  const amount = valueRange('Strength', 0, 100, 1, 100, (v) => { st = { ...st, filterAmount: v }; schedule(); }, '%');
  amount.input.addEventListener('change', commit);
  panel('filters', h('div', { class: 'ie-filters', role: 'group', 'aria-label': 'Filters' }, filterBtns.map((x) => x.b)), amount);
  const paintThumbs = async () => {
    if (!src) return;
    const s = Math.min(src.width, src.height);
    const thumb = document.createElement('canvas');
    thumb.width = 96; thumb.height = 96;
    thumb.getContext('2d')!.drawImage(src, (src.width - s) / 2, (src.height - s) / 2, s, s, 0, 0, 96, 96);
    for (const x of filterBtns) await renderEdit(x.c.getContext('2d', { willReadFrequently: true })!, thumb, { w: 96, h: 96 }, { ...freshState(), filter: x.f.id as FilterId });
  };

  // Text panel
  const newText = (p: Pt): TextItem => {
    const v = view();
    return { kind: 'text', id: newId('t'), x: p.x, y: p.y, text: 'Your text', size: Math.max(12, Math.round(Math.min(v.w, v.h) * 0.09)), ...textDefaults };
  };
  const textChips = h('div', { class: 'ie-chips', role: 'group', 'aria-label': 'Texts on the picture' });
  const tArea = textarea({ class: 'textarea ie-text', rows: '2', spellcheck: 'true' });
  const tFont = select(Object.entries(FONTS).map(([k, f]) => ({ value: k, label: f.label })), 'sans', (v) => editText({ font: v as FontId }, true));
  const tSize = valueRange('Size', 8, 400, 1, 48, (v) => editText({ size: v }, false), ' px');
  tSize.input.addEventListener('change', commit);
  const tColor = colorChoice('Colour', '#FFFFFF', (c, done) => editText({ color: c }, done));
  const tStyle = segmented('Text style', [{ value: 'plain', label: 'Plain' }, { value: 'shadow', label: 'Shadow' }, { value: 'outline', label: 'Outline' }, { value: 'box', label: 'Box' }], 'shadow', (v) => editText({ style: v as TextStyle }, true));
  const tBold = checkbox('Bold', true, (v) => editText({ bold: v }, true));
  const tOpacity = valueRange('Opacity', 10, 100, 1, 100, (v) => editText({ opacity: v / 100 }, false), '%');
  tOpacity.input.addEventListener('change', commit);
  tArea.addEventListener('input', () => editText({ text: tArea.value }, false));
  tArea.addEventListener('change', commit);
  const textEdit = h('div', { class: 'ie-sub' }, field('Text', tArea), field('Font', tFont), tSize, tColor.el,
    h('div', { class: 'field ie-seg' }, h('span', { class: 'label' }, 'Style'), tStyle), tBold, tOpacity,
    button('Delete text', () => { if (sel) removeItem(sel); }, 'ghost'));
  const addText = () => {
    const v = view();
    const it = newText({ x: v.x + v.w / 2, y: v.y + v.h / 2 });
    st = { ...st, items: [...st.items, it] }; sel = it.id;
    commit(); textPanel.sync(); schedule();
    tArea.focus(); tArea.select();
    announce('Text added in the middle. Type to change it, then drag it into place.');
  };
  function editText(p: Partial<TextItem>, done: boolean) {
    const it = selected();
    if (!it || it.kind !== 'text') return;
    replaceItem({ ...it, ...p });
    const { color, font, bold, style, opacity } = { ...it, ...p };
    textDefaults = { color, font, bold, style, opacity };
    if (done) commit();
    if (p.text !== undefined) syncChips();
    schedule();
  }
  const syncChips = () => {
    const texts = st.items.filter((i): i is TextItem => i.kind === 'text');
    textChips.replaceChildren(...texts.map((t, i) => h('button', { type: 'button', class: 'ie-chip', 'aria-pressed': String(t.id === sel), title: t.text, onclick: () => { sel = t.id; textPanel.sync(); schedule(); } },
      `${i + 1}. ${t.text.trim().slice(0, 18) || 'Empty'}`)));
    textChips.hidden = !texts.length;
  };
  const textPanel = {
    el: panel('text', button('Add text', addText, ''), textChips, textEdit),
    sync() {
      syncChips();
      const it = selected();
      textEdit.hidden = !it || it.kind !== 'text';
      if (!it || it.kind !== 'text') return;
      if (document.activeElement !== tArea) tArea.value = it.text;
      tFont.value = it.font; tColor.set(it.color); tBold.input.checked = it.bold;
      tSize.input.max = String(Math.max(400, Math.round(longSide() * 0.4)));
      tSize.set(Math.round(it.size)); tOpacity.set(Math.round(it.opacity * 100));
      tStyle.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(['plain', 'shadow', 'outline', 'box'][i] === it.style)));
    },
  };

  // Draw panel
  const dTool = segmented('Drawing tool', [{ value: 'pen', label: 'Pen' }, { value: 'arrow', label: 'Arrow' }, { value: 'rect', label: 'Box' }, { value: 'highlight', label: 'Marker' }], draw.tool, (v) => { draw.tool = v as typeof draw.tool; });
  const dColor = colorChoice('Colour', draw.color, (c) => { draw.color = c; });
  const dWidth = valueRange('Line width', 1, 20, 1, draw.level, (v) => { draw.level = v; });
  panel('draw', h('div', { class: 'field ie-seg' }, h('span', { class: 'label' }, 'Tool'), dTool), dColor.el, dWidth,
    button('Clear drawing', () => { st = { ...st, items: st.items.filter((i) => !['pen', 'highlight', 'arrow', 'rect'].includes(i.kind)) }; commit(); schedule(); announce('Drawing cleared.'); }, 'ghost'));

  // Blur panel
  const areaList = h('div', { class: 'ie-chips', role: 'group', 'aria-label': 'Hidden areas' });
  const bMode = segmented('Hide with', [{ value: 'blur', label: 'Blur' }, { value: 'pixelate', label: 'Pixelate' }], blurOpts.mode, (v) => { blurOpts.mode = v as 'blur' | 'pixelate'; editArea({ mode: blurOpts.mode }, true); });
  const bStrength = valueRange('Strength', 1, 100, 1, blurOpts.strength, (v) => { blurOpts.strength = v; editArea({ strength: v }, false); });
  bStrength.input.addEventListener('change', commit);
  function editArea(p: Partial<RedactItem>, done: boolean) {
    const it = selected();
    if (!it || it.kind !== 'redact') return;
    replaceItem({ ...it, ...p });
    if (done) commit();
    schedule();
  }
  const addArea = () => {
    const v = view();
    const w = v.w * 0.3, hh = v.h * 0.3;
    const it: RedactItem = { kind: 'redact', id: newId('r'), rect: { x: v.x + (v.w - w) / 2, y: v.y + (v.h - hh) / 2, w, h: hh }, mode: blurOpts.mode, strength: blurOpts.strength };
    st = { ...st, items: [...st.items, it] }; sel = it.id;
    commit(); blurPanel.sync(); schedule();
    stage.focus();
    announce('Area added in the middle. Arrow keys move it, Alt or Option with arrows resizes it.');
  };
  const blurPanel = {
    el: panel('blur', h('div', { class: 'field ie-seg' }, h('span', { class: 'label' }, 'Hide with'), bMode), bStrength,
      h('div', { class: 'ie-2' }, button('Add area', addArea, 'ghost'), button('Remove area', () => { const it = selected(); if (it?.kind === 'redact') removeItem(it.id); }, 'ghost')), areaList),
    sync() {
      const areas = st.items.filter((i): i is RedactItem => i.kind === 'redact');
      areaList.replaceChildren(...areas.map((a, i) => h('button', { type: 'button', class: 'ie-chip', 'aria-pressed': String(a.id === sel), onclick: () => { sel = a.id; blurPanel.sync(); schedule(); } }, `Area ${i + 1}`)));
      areaList.hidden = !areas.length;
      const it = selected();
      if (it?.kind === 'redact') {
        bStrength.set(it.strength);
        bMode.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(['blur', 'pixelate'][i] === it.mode)));
      }
    },
  };

  // Resize panel
  const rw = input({ type: 'number', inputmode: 'numeric', min: '1', max: '20000' });
  const rh = input({ type: 'number', inputmode: 'numeric', min: '1', max: '20000' });
  const lock = checkbox('Keep proportions', true, (v) => { lockRatio = v; });
  const rOut = h('p', { class: 'ie-out', 'aria-live': 'polite' });
  const setResize = (w: number, hh: number) => {
    const c = cropOf(st, size);
    const r = { w: clamp(Math.round(w), 1, 20000), h: clamp(Math.round(hh), 1, 20000) };
    st = { ...st, resize: r.w === Math.round(c.w) && r.h === Math.round(c.h) ? null : r };
    commit(); resizePanel.sync(); schedule();
  };
  const fromInputs = (which: 'w' | 'h') => {
    const c = cropOf(st, size);
    let w = Number(rw.value) || 1, hh = Number(rh.value) || 1;
    if (lockRatio) { if (which === 'w') hh = (w * c.h) / c.w; else w = (hh * c.w) / c.h; }
    setResize(w, hh);
  };
  rw.addEventListener('change', () => fromInputs('w'));
  rh.addEventListener('change', () => fromInputs('h'));
  const pctBtn = (p: number) => button(`${p}%`, () => { const c = cropOf(st, size); setResize((c.w * p) / 100, (c.h * p) / 100); }, 'ghost');
  const resizePanel = {
    el: panel('resize', h('div', { class: 'ie-2' }, field('Width', rw), field('Height', rh)), lock,
      h('div', { class: 'ie-2' }, pctBtn(75), pctBtn(50), pctBtn(25), button('Full size', () => setResize(cropOf(st, size).w, cropOf(st, size).h), 'ghost')), rOut),
    sync() {
      const o = outputSize(st, size), c = cropOf(st, size);
      rw.value = String(o.w); rh.value = String(o.h);
      rOut.replaceChildren(st.resize ? 'Resized from ' : 'Full size: ', h('strong', null, `${Math.round(c.w)} × ${Math.round(c.h)}`));
      cropOut.replaceChildren('Crop: ', h('strong', null, `${Math.round(c.w)} × ${Math.round(c.h)}`), ` of ${oSize().w} × ${oSize().h}`);
      exportPanel.sync();
    },
  };

  function removeItem(id: string) {
    const it = st.items.find((i) => i.id === id);
    st = { ...st, items: st.items.filter((i) => i.id !== id) };
    if (sel === id) sel = null;
    commit(); syncAll(); schedule();
    announce(it?.kind === 'text' ? 'Text deleted.' : 'Area removed.');
  }

  // Export -------------------------------------------------------------------------------------------
  const fmtSeg = segmented('Format', [{ value: 'jpeg', label: 'JPG' }, { value: 'png', label: 'PNG' }, { value: 'webp', label: 'WebP' }], fmt, (v) => { fmt = v as OutKind; exportPanel.sync(); });
  const qual = valueRange('Quality', 1, 100, 1, quality, (v) => { quality = v; });
  const expOut = h('p', { class: 'ie-out' });
  const controls = runControls('Export', async (signal, prog) => {
    if (!full || !file) return;
    ctx.reset(); ctx.error(null);
    commit();
    const t0 = performance.now();
    try {
      prog.set(0.01, 'Starting');
      const res = await exportEdit(full, size, st, fmt, quality, { signal, onProgress: (p, l) => prog.set(p, l) });
      const out = makeFile(res.bytes, renameExt(file.name, EXT[fmt], '-edited'), res.mime);
      const summary = `${res.width} × ${res.height} ${LABEL[fmt]}, ${formatBytes(out.size)}.`;
      ctx.emitResult({ files: [out], summary });
      const lines = describeEdits(st, size);
      ctx.statement({
        title: 'Edit statement',
        lines: [{ label: 'Original', value: `${size.w} × ${size.h}, ${formatBytes(file.size)}` }, ...(lines.length ? lines : [{ label: 'Edits', value: 'none, saved again' }])],
        total: { label: 'OUTPUT', value: `${res.width} × ${res.height} ${LABEL[fmt]}, ${formatBytes(out.size)}` },
        note: `Drawn from the full-size original. Took ${formatDuration(performance.now() - t0)}.`,
      });
      announce(`Exported. ${summary}`);
    } catch (e) { if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e)); }
  });
  controls.go.classList.add('btn--amber');
  const exportPanel = {
    el: h('div', { class: 'panel stack' }, h('div', { class: 'field ie-seg' }, h('span', { class: 'label' }, 'Save as'), fmtSeg), qual, expOut, controls.el),
    sync() {
      qual.hidden = fmt === 'png';
      const o = outputSize(st, size);
      expOut.replaceChildren('Exports ', h('strong', null, `${o.w} × ${o.h} ${LABEL[fmt]}`), fmt === 'jpeg' ? ', transparent areas become white.' : '.');
      fmtSeg.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(['jpeg', 'png', 'webp'][i] === fmt)));
    },
  };

  function syncAll() {
    bar.sync();
    straight.set(st.straighten);
    sliders.forEach((s) => s.r.set(st.adjust[s.k]));
    filterBtns.forEach((x) => x.b.setAttribute('aria-pressed', String(x.f.id === st.filter)));
    amount.set(st.filterAmount);
    aspectSel.value = aspectId;
    textPanel.sync(); blurPanel.sync(); resizePanel.sync();
  }

  // Layout -------------------------------------------------------------------------------------------
  const loading = h('div', { class: 'ie-load', hidden: true });
  const tools = h('div', { class: 'panel ie-tools' }, tablist, ...panels.values());
  const editor = h('div', { class: 'ie', hidden: true }, bar.el,
    h('div', { class: 'ie-main' }, h('div', { class: 'ie-stagewrap' }, stage, hint), h('div', { class: 'ie-side' }, tools, exportPanel.el)));
  const drop = dropZone({
    accept: ctx.meta.accepts, multiple: false, label: 'Drop a photo to edit', hint: 'or click to choose. JPG, PNG, WebP, HEIC and more. Nothing is uploaded.',
    onFiles: (f) => void open(f[0]),
    onReject: (bad) => ctx.error(`${bad[0].name} is not an image. The editor opens JPG, PNG, WebP, HEIC, AVIF, GIF, TIFF and SVG files.`),
  });

  async function open(f: File) {
    ctx.error(null); ctx.reset();
    drop.hidden = true; editor.hidden = true;
    loading.hidden = false; loading.replaceChildren(loader('your photo', 'Decoding on this device. Nothing is uploaded.'));
    try {
      const img = await loadBitmap(f);
      full?.close();
      full = img.bitmap; size = { w: img.bitmap.width, h: img.bitmap.height }; file = f;
      const d = fitLong(size.w, size.h, PREVIEW_SRC);
      src = document.createElement('canvas');
      src.width = d.w; src.height = d.h;
      const sg = src.getContext('2d')!;
      sg.imageSmoothingQuality = 'high';
      sg.drawImage(full, 0, 0, d.w, d.h);
      st = freshState(); hist = historyOf(st); sel = null;
      if (preFilter || preSharpen) { st = { ...st, filter: preFilter || 'none', adjust: { ...st.adjust, sharpen: preSharpen } }; hist = record(hist, st); } aspectId = 'free'; comparing = false; cmpBtn.setAttribute('aria-pressed', 'false');
      fmt = defaultFormat(f);
      info.textContent = `${f.name} · ${size.w} × ${size.h} · ${formatBytes(f.size)}`;
      info.title = f.name;
      canvas.setAttribute('aria-label', `Preview of ${f.name} with your edits`);
      loading.hidden = true; editor.hidden = false; controls.setEnabled(true);
      syncAll(); setTab(tab); void paintThumbs();
      announce(`${f.name} opened, ${size.w} by ${size.h} pixels.`);
    } catch (e) {
      loading.hidden = true;
      drop.hidden = false;
      if (!file) editor.hidden = true; else editor.hidden = false;
      if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e));
    }
  }

  const onKey = (e: KeyboardEvent) => {
    if (!src || editor.hidden || !(e.metaKey || e.ctrlKey) || typingTarget(e.target)) return;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); doUndo(); }
    else if ((k === 'z' && e.shiftKey) || (k === 'y' && e.ctrlKey)) { e.preventDefault(); doRedo(); }
  };
  document.addEventListener('keydown', onKey);

  root.append(h('style', null, CSS + WIDGET_CSS), drop, loading, editor);
  setTab(tab);
  if (ctx.initialFiles.length) void open(ctx.initialFiles[0]);
  return () => { document.removeEventListener('keydown', onKey); full?.close(); clearTimeout(keyCommit); };
}
