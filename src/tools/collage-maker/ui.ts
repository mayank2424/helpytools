import type { ToolContext } from '../../kit/types';
import { h, field, segmented, button, input, select, range, progress, announce, dropZone, fileList } from '../../kit/dom';
import { makeFile } from '../../kit/files';
import { formatBytes, formatDuration } from '../../kit/format';
import { loadBitmap } from '../convert-image/client';
import { IMAGE_ACCEPT } from '../gif-maker/frames';
import {
  templatesFor, templateLabel, templateCells, cellBoxes, coverCrop, nudgePan, boxAt, swapItems, SIZE_PRESETS,
  MIN_IMAGES, MAX_IMAGES, type TemplateId, type Box,
} from './logic';

interface Slot { file: File; bmp: ImageBitmap; w: number; h: number; zoom: number; panX: number; panY: number }

const CSS = `
.cm-stage { position: relative; padding: 12px; }
.cm-stage canvas { display: block; width: auto; height: auto; max-width: 100%; max-height: 560px; margin: 0 auto; object-fit: fill; touch-action: none; cursor: grab; border-radius: 4px; }
.cm-stage canvas:focus-visible { outline: 2px solid var(--focus, var(--amber)); outline-offset: 3px; }
.cm-stage canvas.is-dragging { cursor: grabbing; }
.cm-color { width: 64px; min-height: 44px; padding: 4px; }
.cm-cell { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); gap: 14px 16px; align-items: end; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let slots: Slot[] = [];
  let template: TemplateId = 'grid';
  let preset = SIZE_PRESETS[0];
  let gap = 12;
  let format: 'png' | 'jpeg' = 'jpeg';
  let dragMode: 'swap' | 'pan' = 'swap';
  let selected = 0;
  let hover = -1;
  let busy = false;

  const canvas = h('canvas', { width: 1, height: 1, tabindex: '0', role: 'img', 'aria-label': 'Collage preview. Drag a photo onto another to swap them. Arrow keys move the selected photo in its cell, plus and minus zoom.' }) as HTMLCanvasElement;
  const stage = h('div', { class: 'preview cm-stage', hidden: true }, canvas);
  const listSlot = h('div');
  const tplSlot = h('div');
  const opts = h('div', { class: 'panel stack', hidden: true });
  const cellPanel = h('div', { class: 'panel stack', hidden: true });
  const info = h('p', { class: 'muted', style: 'font-size:14px', 'aria-live': 'polite', 'data-collage-info': '' });
  const prog = progress();
  const go = button('Make collage', () => run(), '', { disabled: true });
  const bg = input({ type: 'color', value: '#ffffff', class: 'input cm-color' }) as HTMLInputElement;
  const gapLabel = () => `Gap: ${gap} px`;
  const gapRange = range(0, 80, 1, gap, (v) => { gap = v; gapField.querySelector('label')!.textContent = gapLabel(); paint(); });
  const gapField = field(gapLabel(), gapRange);
  const sizeSel = select(SIZE_PRESETS.map((p) => ({ value: p.value, label: p.label })), preset.value, (v) => { preset = SIZE_PRESETS.find((p) => p.value === v)!; paint(); });
  const cellSel = select([], '', (v) => { selected = Number(v); syncCell(); paint(); });
  const zoomLabel = () => `Zoom: ${(slots[selected]?.zoom ?? 1).toFixed(2)}x`;
  const zoomRange = range(1, 4, 0.05, 1, (v) => { const s = slots[selected]; if (s) { s.zoom = v; zoomField.querySelector('label')!.textContent = zoomLabel(); paint(); } });
  const zoomField = field(zoomLabel(), zoomRange);
  const swapSel = select([], '');
  const drop = dropZone({
    accept: IMAGE_ACCEPT, multiple: true, label: `Drop ${MIN_IMAGES} to ${MAX_IMAGES} photos`, hint: 'They fill the cells in order; drag to swap them after. Nothing is uploaded.',
    onFiles: (f) => { ctx.error(null); void add(f); },
    onReject: (bad) => ctx.error(`${bad[0].name} is not an image. This tool opens JPG, PNG, WebP, GIF, AVIF, HEIC, TIFF, BMP and SVG files.`),
  });

  async function add(files: File[]) {
    const room = MAX_IMAGES - slots.length;
    if (room <= 0) { ctx.error(`A collage holds up to ${MAX_IMAGES} photos. Remove one to add another.`); return; }
    const errors: string[] = [];
    busy = true; prog.busy('Reading photos');
    for (const file of files.slice(0, room)) {
      try {
        const l = await loadBitmap(file);
        slots.push({ file, bmp: l.bitmap, w: l.width, h: l.height, zoom: 1, panX: 0, panY: 0 });
      } catch (e) { errors.push(e instanceof Error && e.message ? e.message : `${file.name} could not be read as an image.`); }
    }
    busy = false; prog.hide();
    if (files.length > room) errors.push(`A collage holds up to ${MAX_IMAGES} photos, so only the first ${room === 1 ? 'one was' : `${room} were`} added.`);
    if (errors.length) ctx.error(errors.join(' '));
    refresh();
  }
  function remove(i: number) {
    const [s] = slots.splice(i, 1);
    s?.bmp.close();
    if (selected >= slots.length) selected = Math.max(0, slots.length - 1);
    refresh();
    announce(`Removed ${s?.file.name}.`);
  }

  function refresh() {
    const n = slots.length;
    listSlot.replaceChildren(n ? fileList(slots.map((s) => s.file), remove) : '');
    const tpls = templatesFor(Math.max(n, MIN_IMAGES));
    if (!tpls.includes(template)) template = 'grid';
    tplSlot.replaceChildren(field('Layout', segmented('Layout', tpls.map((t) => ({ value: t, label: templateLabel(t, Math.max(n, MIN_IMAGES)) })), template, (v) => { template = v as TemplateId; paint(); })));
    const show = n >= 1;
    stage.hidden = !show; opts.hidden = !show; cellPanel.hidden = !show;
    go.disabled = n < MIN_IMAGES || busy;
    syncCell();
    paint();
  }
  function syncCell() {
    cellSel.replaceChildren(...slots.map((s, i) => h('option', { value: String(i) }, `${i + 1}: ${s.file.name}`)));
    cellSel.value = String(selected);
    swapSel.replaceChildren(...slots.map((s, i) => (i === selected ? null : h('option', { value: String(i) }, `${i + 1}: ${s.file.name}`))).filter(Boolean) as HTMLOptionElement[]);
    const s = slots[selected];
    zoomRange.value = String(s?.zoom ?? 1);
    zoomField.querySelector('label')!.textContent = zoomLabel();
  }

  const boxes = (): Box[] => cellBoxes(templateCells(template, Math.max(slots.length, 1)), preset.w, preset.h, gap);

  function render(g: CanvasRenderingContext2D, s: number, chrome: boolean) {
    g.setTransform(s, 0, 0, s, 0, 0);
    g.fillStyle = bg.value;
    g.fillRect(0, 0, preset.w, preset.h);
    g.imageSmoothingQuality = 'high';
    boxes().forEach((b, i) => {
      const sl = slots[i];
      if (!sl) return;
      const c = coverCrop(sl.w, sl.h, b.w, b.h, sl.zoom, sl.panX, sl.panY);
      g.drawImage(sl.bmp, c.sx, c.sy, c.sw, c.sh, b.x, b.y, b.w, b.h);
    });
    if (!chrome) return;
    const bx = boxes();
    const mark = (i: number, colour: string, dash: number[]) => {
      const b = bx[i];
      if (!b) return;
      g.save(); g.setLineDash(dash.map((d) => d / s)); g.lineWidth = 3 / s; g.strokeStyle = colour;
      g.strokeRect(b.x + 1.5 / s, b.y + 1.5 / s, b.w - 3 / s, b.h - 3 / s); g.restore();
    };
    if (slots.length > 1) mark(selected, '#f2a516', []);
    if (hover >= 0 && hover !== selected) mark(hover, '#ffffff', [8, 6]);
  }
  function paint() {
    if (!slots.length) return;
    const box = stage.getBoundingClientRect();
    const target = Math.min(1100, Math.max(320, box.width || 720)) * Math.min(2, window.devicePixelRatio || 1);
    const s = Math.min(1, target / preset.w);
    canvas.width = Math.round(preset.w * s); canvas.height = Math.round(preset.h * s);
    render(canvas.getContext('2d')!, s, true);
    info.textContent = `${slots.length} of ${MAX_IMAGES} photos, ${templateLabel(template, Math.max(slots.length, MIN_IMAGES))}, ${preset.w}x${preset.h} pixels.${slots.length < MIN_IMAGES ? ' Add at least one more photo.' : ''}`;
  }

  /* --------------------------------------------------- pointer + keys */
  const toOut = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * preset.w, y: ((e.clientY - r.top) / r.height) * preset.h };
  };
  let drag: { id: number; idx: number; x: number; y: number; moved: boolean } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (!slots.length || e.button !== 0) return;
    const p = toOut(e);
    const idx = boxAt(boxes(), p.x, p.y);
    if (idx < 0 || !slots[idx]) return;
    selected = idx; syncCell();
    drag = { id: e.pointerId, idx, x: p.x, y: p.y, moved: false };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    canvas.classList.add('is-dragging');
    paint();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const p = toOut(e);
    const dx = p.x - drag.x; const dy = p.y - drag.y;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;
    if (dragMode === 'pan') {
      const sl = slots[drag.idx]; const b = boxes()[drag.idx];
      const c = coverCrop(sl.w, sl.h, b.w, b.h, sl.zoom, sl.panX, sl.panY);
      sl.panX = nudgePan(sl.panX, dx, sl.w, c.sw, c.scale);
      sl.panY = nudgePan(sl.panY, dy, sl.h, c.sh, c.scale);
      drag.x = p.x; drag.y = p.y;
    } else {
      const t = boxAt(boxes(), p.x, p.y);
      hover = t >= 0 && slots[t] ? t : -1;
    }
    paint();
  });
  const end = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    canvas.classList.remove('is-dragging');
    if (dragMode === 'swap' && d.moved && hover >= 0 && hover !== d.idx) {
      slots = swapItems(slots, d.idx, hover);
      selected = hover;
      announce(`Swapped photos ${d.idx + 1} and ${hover + 1}.`);
      hover = -1;
      refresh();
      return;
    }
    hover = -1;
    paint();
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('keydown', (e) => {
    const sl = slots[selected];
    if (!sl) return;
    const step = e.shiftKey ? 0.25 : 0.05;
    if (e.key === 'ArrowLeft') sl.panX = Math.max(-1, sl.panX - step);
    else if (e.key === 'ArrowRight') sl.panX = Math.min(1, sl.panX + step);
    else if (e.key === 'ArrowUp') sl.panY = Math.max(-1, sl.panY - step);
    else if (e.key === 'ArrowDown') sl.panY = Math.min(1, sl.panY + step);
    else if (e.key === '+' || e.key === '=') sl.zoom = Math.min(4, sl.zoom + 0.1);
    else if (e.key === '-') sl.zoom = Math.max(1, sl.zoom - 0.1);
    else if (e.key === 'Tab' || !/^[1-9]$/.test(e.key)) return;
    else { const i = Number(e.key) - 1; if (slots[i]) selected = i; }
    e.preventDefault();
    syncCell(); paint();
  });
  const onResize = () => paint();
  window.addEventListener('resize', onResize);

  async function run() {
    if (slots.length < MIN_IMAGES) return;
    ctx.reset(); ctx.error(null);
    go.disabled = true; prog.busy('Drawing the collage');
    const t0 = performance.now();
    try {
      const c = document.createElement('canvas');
      c.width = preset.w; c.height = preset.h;
      render(c.getContext('2d')!, 1, false);
      const mime = format === 'png' ? 'image/png' : 'image/jpeg';
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, mime, 0.92));
      if (!blob) throw new Error('The collage could not be encoded. Try a smaller size.');
      const file = makeFile(blob, `collage-${preset.w}x${preset.h}.${format === 'png' ? 'png' : 'jpg'}`, mime);
      const summary = `${file.name}: ${formatBytes(file.size)}, ${slots.length} photos.`;
      ctx.emitResult({ files: [file], summary });
      ctx.statement({
        title: 'Collage statement',
        lines: [
          { label: 'Photos', value: String(slots.length) },
          { label: 'Layout', value: templateLabel(template, slots.length) },
          { label: 'Size', value: `${preset.w}x${preset.h}` },
          { label: 'Gap', value: `${gap} px` },
          { label: 'Format', value: format === 'png' ? 'PNG' : 'JPG, quality 92' },
          { label: 'Uploaded', value: '0 bytes' },
        ],
        total: { label: 'OUTPUT', value: formatBytes(file.size) },
        note: `Took ${formatDuration(performance.now() - t0)} on this device.`,
      });
      announce(summary);
    } catch (e) { ctx.error(e instanceof Error ? e.message : String(e)); }
    finally { prog.hide(); go.disabled = slots.length < MIN_IMAGES; }
  }

  bg.addEventListener('input', () => paint());
  opts.append(
    tplSlot,
    h('div', { class: 'grid-2' }, field('Output size', sizeSel), gapField),
    h('div', { class: 'grid-2' },
      field('Background', bg, 'Shows in the gaps.'),
      field('Format', segmented('Format', [{ value: 'jpeg', label: 'JPG' }, { value: 'png', label: 'PNG' }], format, (v) => { format = v as typeof format; }))),
    info);
  cellPanel.append(
    field('Dragging on the preview', segmented('Dragging on the preview', [{ value: 'swap', label: 'Swaps photos' }, { value: 'pan', label: 'Moves the photo in its cell' }], dragMode, (v) => { dragMode = v as typeof dragMode; })),
    h('div', { class: 'cm-cell' },
      field('Selected photo', cellSel),
      zoomField,
      h('div', { class: 'field' }, h('label', { for: 'cm-swap' }, 'Swap with'), h('div', { class: 'row', style: 'flex-wrap:nowrap' }, Object.assign(swapSel, { id: 'cm-swap' }), button('Swap', () => {
        const j = Number(swapSel.value);
        if (!slots[j] || j === selected) return;
        slots = swapItems(slots, selected, j); announce(`Swapped photos ${selected + 1} and ${j + 1}.`); selected = j; refresh();
      }, 'ghost'))),
      h('div', { class: 'row' }, button('Reset framing', () => { const s = slots[selected]; if (s) { s.zoom = 1; s.panX = 0; s.panY = 0; syncCell(); paint(); } }, 'ghost'))));
  root.append(h('style', null, CSS), drop, listSlot, stage, opts, cellPanel, h('div', { class: 'row' }, go), prog.el);
  refresh();
  if (ctx.initialFiles.length) void add(ctx.initialFiles.slice(0, MAX_IMAGES));
  return () => { window.removeEventListener('resize', onResize); slots.forEach((s) => s.bmp.close()); };
}
