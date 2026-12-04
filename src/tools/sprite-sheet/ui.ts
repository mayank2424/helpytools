import type { ToolContext } from '../../kit/types';
import { h, field, segmented, button, input, checkbox, progress, announce, dropZone, copyButton } from '../../kit/dom';
import { makeFile, baseName } from '../../kit/files';
import { formatBytes, formatDuration, plural } from '../../kit/format';
import { loadBitmap } from '../convert-image/client';
import { imageStrip, STRIP_CSS, IMAGE_ACCEPT, type Entry } from '../gif-maker/frames';
import { gridLayout, packLayout, spriteCss, spriteJson, splitRects, isEmpty, frameName, autoColumns, classNames, type Layout } from './logic';

const CSS = `${STRIP_CSS}
.ss-prev { padding: 12px; }
.ss-prev canvas { max-width: 100%; height: auto; max-height: 420px; }
.ss-num { max-width: 120px; }
.ss-code { max-height: 240px; overflow: auto; white-space: pre; font: 400 12.5px/1.5 var(--mono); }
`;

const MAX_SIDE = 16384;

const toPng = (c: HTMLCanvasElement) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('The image could not be encoded. It may be too large for this browser.'))), 'image/png'));

function num(value: string, min: number, max: number): HTMLInputElement {
  return input({ type: 'number', min: String(min), max: String(max), step: '1', value, inputmode: 'numeric', class: 'input ss-num' }) as HTMLInputElement;
}
const intOf = (i: HTMLInputElement, min: number, max: number, fallback: number) => {
  const v = Math.round(Number(i.value));
  return Number.isFinite(v) && i.value !== '' ? Math.max(min, Math.min(max, v)) : fallback;
};

export function mount(root: HTMLElement, ctx: ToolContext) {
  let mode: 'make' | 'split' = 'make';
  const makePane = h('div', { class: 'stack' });
  const splitPane = h('div', { class: 'stack', hidden: true });
  const modeSeg = segmented('Mode', [{ value: 'make', label: 'Make a sheet' }, { value: 'split', label: 'Split a sheet' }], mode, (v) => {
    mode = v as typeof mode; makePane.hidden = mode !== 'make'; splitPane.hidden = mode !== 'split'; ctx.reset(); ctx.error(null);
  });

  /* ------------------------------------------------------------ make */
  let entries: Entry[] = [];
  let layoutKind: 'grid' | 'packed' = 'grid';
  const cols = num('', 1, 100);
  cols.placeholder = 'Auto';
  const pad = num('2', 0, 64);
  const prefix = input({ value: 'sprite', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', class: 'input', style: 'max-width:200px' }) as HTMLInputElement;
  const sheetCanvas = h('canvas', { width: 1, height: 1, role: 'img', 'aria-label': 'Preview of the sprite sheet' }) as HTMLCanvasElement;
  const sheetPrev = h('div', { class: 'preview ss-prev', hidden: true }, sheetCanvas);
  const makeInfo = h('p', { class: 'muted', style: 'font-size:14px', 'aria-live': 'polite', 'data-sheet-info': '' });
  const makeOpts = h('div', { class: 'panel stack', hidden: true });
  const codeSlot = h('div', { class: 'stack' });
  const makeProg = progress();
  const makeBtn = button('Make sprite sheet', () => make(), '', { disabled: true });
  const colsField = field('Columns', cols, 'Leave empty for a square-ish grid.');
  const strip = imageStrip(ctx, {
    label: 'Drop the sprite images', hint: 'PNG with transparency works best. Reorder them next. Nothing is uploaded.', max: 400,
    onChange: (e) => { entries = e; refreshMake(); },
    onBusy: (b) => { if (b) makeProg.busy('Reading images'); else makeProg.hide(); },
  });

  const layout = (): Layout => {
    const items = entries.map((e) => ({ name: e.file.name, w: e.w, h: e.h }));
    const p = intOf(pad, 0, 64, 0);
    return layoutKind === 'grid' ? gridLayout(items, intOf(cols, 1, 100, autoColumns(items.length)), p) : packLayout(items, p);
  };
  function drawSheet(c: HTMLCanvasElement, l: Layout, scale: number) {
    c.width = Math.max(1, Math.round(l.width * scale)); c.height = Math.max(1, Math.round(l.height * scale));
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, c.width, c.height);
    g.imageSmoothingEnabled = scale !== 1;
    l.frames.forEach((f, i) => g.drawImage(entries[i].bmp, f.x * scale, f.y * scale, f.w * scale, f.h * scale));
  }
  function refreshMake() {
    const n = entries.length;
    makeOpts.hidden = !n; sheetPrev.hidden = !n; makeBtn.disabled = !n;
    colsField.hidden = layoutKind !== 'grid';
    if (!n) { makeInfo.textContent = ''; return; }
    const l = layout();
    drawSheet(sheetCanvas, l, Math.min(1, 900 / Math.max(l.width, l.height)));
    makeInfo.textContent = `${plural(n, 'frame')}, sheet ${l.width}x${l.height} pixels.${l.width > MAX_SIDE || l.height > MAX_SIDE ? ` That is larger than ${MAX_SIDE} pixels on a side, which browsers can't draw. Use more columns or the packed layout.` : ''}`;
  }

  async function make() {
    if (!entries.length) return;
    ctx.reset(); ctx.error(null);
    const pre = prefix.value.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'sprite';
    const l = layout();
    if (l.width > MAX_SIDE || l.height > MAX_SIDE) { ctx.error(`The sheet would be ${l.width}x${l.height} pixels, larger than browsers can draw (${MAX_SIDE} on a side). Use more columns or the packed layout.`); return; }
    makeBtn.disabled = true; makeProg.busy('Drawing the sheet');
    const t0 = performance.now();
    try {
      const c = document.createElement('canvas');
      drawSheet(c, l, 1);
      const png = makeFile(await toPng(c), 'spritesheet.png', 'image/png');
      const cp = /^[a-z_]/.test(pre) ? pre : `s${pre}`;
      const css = spriteCss(l, png.name, cp);
      const json = spriteJson(l, png.name);
      const files = [png, makeFile(css, 'spritesheet.css', 'text/css'), makeFile(json, 'spritesheet.json', 'application/json')];
      const summary = `Sprite sheet of ${plural(l.frames.length, 'frame')}, ${l.width}x${l.height} pixels, with CSS and a JSON frame map.`;
      ctx.emitResult({ files, summary });
      const pre1 = h('pre', { class: 'code-out ss-code', tabindex: '0', 'aria-label': 'Generated CSS' }, css);
      codeSlot.replaceChildren(h('div', { class: 'row', style: 'justify-content:space-between' }, h('p', { class: 'label' }, 'CSS'), copyButton(() => css, 'Copy CSS')), pre1,
        h('p', { class: 'muted', style: 'font-size:13px' }, `Use it as <span class="${cp} ${cp}-${classNames([l.frames[0].name])[0]}"></span>.`));
      ctx.statement({
        title: 'Sprite sheet statement',
        lines: [
          { label: 'Frames', value: String(l.frames.length) },
          { label: 'Layout', value: layoutKind === 'grid' ? `grid, ${intOf(cols, 1, 100, autoColumns(l.frames.length))} columns` : 'packed' },
          { label: 'Padding', value: `${intOf(pad, 0, 64, 0)} px` },
          { label: 'Sheet', value: `${l.width}x${l.height}` },
          { label: 'PNG', value: formatBytes(png.size) },
          { label: 'Uploaded', value: '0 bytes' },
        ],
        total: { label: 'FILES', value: '3' },
        note: `Took ${formatDuration(performance.now() - t0)} on this device.`,
      });
      announce(summary);
    } catch (e) { ctx.error(e instanceof Error ? e.message : String(e)); }
    finally { makeProg.hide(); makeBtn.disabled = !entries.length; }
  }

  const layoutSeg = segmented('Layout', [{ value: 'grid', label: 'Grid' }, { value: 'packed', label: 'Packed' }], layoutKind, (v) => { layoutKind = v as typeof layoutKind; refreshMake(); });
  [cols, pad].forEach((i) => i.addEventListener('input', () => refreshMake()));
  makeOpts.append(
    h('div', { class: 'grid-2' }, field('Layout', layoutSeg, 'Grid gives every frame the same cell. Packed fits mixed sizes tightly.'), colsField),
    h('div', { class: 'grid-2' }, field('Padding (px)', pad, 'Space between frames and around the edge.'), field('CSS class prefix', prefix)),
    makeInfo);
  makePane.append(strip.el, sheetPrev, makeOpts, h('div', { class: 'row' }, makeBtn), makeProg.el, codeSlot);

  /* ----------------------------------------------------------- split */
  let sheet: { file: File; bmp: ImageBitmap; w: number; h: number } | null = null;
  const sCols = num('4', 1, 200);
  const sRows = num('1', 1, 200);
  const sGap = num('0', 0, 512);
  const sMargin = num('0', 0, 512);
  const skip = checkbox('Leave out empty (fully transparent) frames', true);
  const splitCanvas = h('canvas', { width: 1, height: 1, role: 'img', 'aria-label': 'The sheet with the frame grid drawn over it' }) as HTMLCanvasElement;
  const splitPrev = h('div', { class: 'preview ss-prev', hidden: true }, splitCanvas);
  const splitInfo = h('p', { class: 'muted', style: 'font-size:14px', 'aria-live': 'polite', 'data-split-info': '' });
  const splitOpts = h('div', { class: 'panel stack', hidden: true });
  const splitProg = progress();
  const splitBtn = button('Split into frames', () => split(), '', { disabled: true });
  const sheetDrop = dropZone({
    accept: IMAGE_ACCEPT, multiple: false, label: 'Drop a sprite sheet', hint: 'One image laid out in rows and columns. Nothing is uploaded.',
    onFiles: async ([f]) => {
      ctx.error(null); ctx.reset();
      try {
        const l = await loadBitmap(f);
        sheet?.bmp.close();
        sheet = { file: f, bmp: l.bitmap, w: l.width, h: l.height };
        refreshSplit();
        announce(`${f.name} loaded, ${l.width}x${l.height}.`);
      } catch (e) { ctx.error(e instanceof Error ? e.message : `${f.name} could not be read as an image.`); }
    },
    onReject: (bad) => ctx.error(`${bad[0].name} is not an image. Drop a PNG, WebP, JPG or GIF sprite sheet.`),
  });
  const plan = () => splitRects(sheet!.w, sheet!.h, intOf(sCols, 1, 200, 1), intOf(sRows, 1, 200, 1), intOf(sGap, 0, 512, 0), intOf(sMargin, 0, 512, 0));
  function refreshSplit() {
    splitOpts.hidden = !sheet; splitPrev.hidden = !sheet; splitBtn.disabled = !sheet;
    if (!sheet) return;
    const s = Math.min(1, 900 / Math.max(sheet.w, sheet.h));
    splitCanvas.width = Math.round(sheet.w * s); splitCanvas.height = Math.round(sheet.h * s);
    const g = splitCanvas.getContext('2d')!;
    g.clearRect(0, 0, splitCanvas.width, splitCanvas.height);
    g.imageSmoothingEnabled = s !== 1;
    g.drawImage(sheet.bmp, 0, 0, splitCanvas.width, splitCanvas.height);
    try {
      const p = plan();
      g.lineWidth = 1;
      for (const r of p.rects) {
        g.strokeStyle = 'rgba(0,0,0,0.75)'; g.strokeRect(r.x * s + 0.5, r.y * s + 0.5, p.w * s - 1, p.h * s - 1);
        g.strokeStyle = 'rgba(255,255,255,0.75)'; g.strokeRect(r.x * s + 1.5, r.y * s + 1.5, p.w * s - 3, p.h * s - 3);
      }
      splitInfo.textContent = `${sheet.file.name}: ${sheet.w}x${sheet.h}. ${plural(p.rects.length, 'frame')} of ${p.w}x${p.h}.`;
      splitBtn.disabled = false;
    } catch (e) { splitInfo.textContent = e instanceof Error ? e.message : String(e); splitBtn.disabled = true; }
  }
  async function split() {
    if (!sheet) return;
    ctx.reset(); ctx.error(null);
    let p: ReturnType<typeof plan>;
    try { p = plan(); } catch (e) { ctx.error(e instanceof Error ? e.message : String(e)); return; }
    splitBtn.disabled = true;
    const t0 = performance.now();
    try {
      const c = document.createElement('canvas');
      c.width = p.w; c.height = p.h;
      const g = c.getContext('2d', { willReadFrequently: true })!;
      const stem = baseName(sheet.file.name);
      const files: File[] = [];
      let skipped = 0;
      for (let i = 0; i < p.rects.length; i++) {
        splitProg.set(i / p.rects.length, `Frame ${i + 1} of ${p.rects.length}`);
        g.clearRect(0, 0, p.w, p.h);
        g.drawImage(sheet.bmp, p.rects[i].x, p.rects[i].y, p.w, p.h, 0, 0, p.w, p.h);
        if (skip.input.checked && isEmpty(g.getImageData(0, 0, p.w, p.h).data)) { skipped++; continue; }
        files.push(makeFile(await toPng(c), frameName(stem, i, p.rects.length), 'image/png'));
      }
      if (!files.length) { ctx.error('Every frame is empty (fully transparent). Check the columns and rows.'); return; }
      const summary = `${plural(files.length, 'frame')} of ${p.w}x${p.h} pixels${skipped ? `, ${skipped} empty ${skipped === 1 ? 'frame' : 'frames'} left out` : ''}.`;
      ctx.emitResult({ files, summary });
      ctx.statement({
        title: 'Split statement',
        lines: [
          { label: 'Sheet', value: `${sheet.w}x${sheet.h}` },
          { label: 'Grid', value: `${intOf(sCols, 1, 200, 1)} columns, ${intOf(sRows, 1, 200, 1)} rows` },
          { label: 'Frame size', value: `${p.w}x${p.h}` },
          { label: 'Empty, left out', value: String(skipped) },
          { label: 'Uploaded', value: '0 bytes' },
        ],
        total: { label: 'FRAMES', value: String(files.length) },
        note: `Took ${formatDuration(performance.now() - t0)} on this device.`,
      });
      announce(summary);
    } catch (e) { ctx.error(e instanceof Error ? e.message : String(e)); }
    finally { splitProg.hide(); splitBtn.disabled = !sheet; }
  }
  [sCols, sRows, sGap, sMargin].forEach((i) => i.addEventListener('input', () => refreshSplit()));
  splitOpts.append(
    h('div', { class: 'grid-2' }, field('Columns', sCols), field('Rows', sRows)),
    h('div', { class: 'grid-2' }, field('Gap between frames (px)', sGap), field('Margin around the edge (px)', sMargin)),
    skip, splitInfo);
  splitPane.append(sheetDrop, splitPrev, splitOpts, h('div', { class: 'row' }, splitBtn), splitProg.el);

  root.append(h('style', null, CSS), field('Mode', modeSeg), makePane, splitPane);
  if (ctx.initialFiles.length) void strip.add(ctx.initialFiles);
  return () => { strip.destroy(); sheet?.bmp.close(); };
}
