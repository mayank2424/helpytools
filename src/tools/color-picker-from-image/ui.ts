import type { ToolContext } from '../../kit/types';
import { h, segmented, copyButton, announce, field } from '../../kit/dom';
import { imageQueue, imageStyles, loadBitmap, bitmapPixels } from '../convert-image/client';
import { pickAt, pushHistory, nudge, hex, rgbText, hslText, isLight } from './logic';
import type { RGB } from '../image-color-palette/logic';

const ZOOM = 11;   // magnifier shows ZOOM x ZOOM source pixels
const CELL = 11;   // each drawn this big
const CSS = `
.cp .cp-stage{position:relative;max-width:100%;margin:0 auto;touch-action:none;border:1px solid var(--rule);border-radius:8px;overflow:hidden;background:repeating-conic-gradient(var(--paper-2) 0 25%,var(--card) 0 50%) 0 0/16px 16px}
.cp .cp-stage canvas.cp-img{display:block;width:100%;height:auto;cursor:crosshair;outline:none}
.cp .cp-stage canvas.cp-img:focus-visible{box-shadow:inset 0 0 0 3px var(--focus)}
.cp .cp-mark{position:absolute;width:18px;height:18px;margin:-9px 0 0 -9px;border:2px solid #fff;border-radius:50%;box-shadow:0 0 0 1.5px #000;pointer-events:none}
.cp .cp-mag{position:absolute;width:${ZOOM * CELL}px;height:${ZOOM * CELL}px;border:2px solid var(--ink);border-radius:50%;box-shadow:0 6px 18px rgba(0,0,0,.3);pointer-events:none;image-rendering:pixelated;background:var(--card)}
.cp .cp-now{display:grid;grid-template-columns:96px minmax(0,1fr);gap:14px;align-items:stretch}
.cp .cp-chip{border-radius:10px;border:1.5px solid var(--ink);display:flex;align-items:flex-end;padding:8px;font:600 12px/1 var(--mono)}
.cp .cp-vals{display:flex;flex-direction:column;gap:6px}
.cp .cp-val{display:flex;align-items:center;justify-content:space-between;gap:8px;font:400 14px/1.2 var(--mono)}
.cp .cp-val .btn{min-height:34px;padding:0 10px;font-size:13px}
.cp .cp-hist{display:flex;flex-wrap:wrap;gap:6px;list-style:none;margin:0;padding:0}
.cp .cp-hist button{width:44px;height:44px;border-radius:8px;border:1.5px solid var(--rule-strong);cursor:pointer;padding:0}
.cp .cp-hist button:hover{border-color:var(--ink)}
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let px: { data: Uint8ClampedArray; width: number; height: number } | null = null;
  let size = 1;
  let point = { x: 0, y: 0 };
  let history: string[] = [];

  const img = h('canvas', { class: 'cp-img', tabindex: '0', role: 'img', 'aria-label': 'Image to pick a colour from. Arrow keys move the marker, Enter picks.', 'data-pick-canvas': '' }) as HTMLCanvasElement;
  const mark = h('span', { class: 'cp-mark', hidden: true });
  const mag = h('canvas', { class: 'cp-mag', width: String(ZOOM * CELL), height: String(ZOOM * CELL), hidden: true, 'aria-hidden': 'true' }) as HTMLCanvasElement;
  const stage = h('div', { class: 'cp-stage' }, img, mark, mag);
  const now = h('div', { class: 'cp-now', 'aria-live': 'polite', hidden: true, 'data-picked': '' });
  const hist = h('ul', { class: 'cp-hist', 'aria-label': 'Earlier picks' });
  const histWrap = h('div', { class: 'stack', style: 'gap:6px', hidden: true }, h('p', { class: 'label' }, 'History'), hist);
  const editor = h('div', { class: 'stack', hidden: true });

  const toImage = (cx: number, cy: number) => {
    const r = img.getBoundingClientRect();
    return { x: Math.floor(((cx - r.left) / r.width) * img.width), y: Math.floor(((cy - r.top) / r.height) * img.height) };
  };

  function showAt(p: { x: number; y: number }, touch = false) {
    if (!px) return;
    point = { x: Math.min(px.width - 1, Math.max(0, p.x)), y: Math.min(px.height - 1, Math.max(0, p.y)) };
    const r = img.getBoundingClientRect();
    const sx = ((point.x + 0.5) / img.width) * r.width, sy = ((point.y + 0.5) / img.height) * r.height;
    mark.hidden = false; mark.style.left = `${sx}px`; mark.style.top = `${sy}px`;
    const m = ZOOM * CELL;
    mag.hidden = false;
    mag.style.left = `${Math.min(r.width - m - 4, Math.max(4, sx - m / 2))}px`;
    mag.style.top = `${touch || sy > r.height - m - 30 ? Math.max(4, sy - m - 36) : sy + 24}px`;
    const g = mag.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, m, m);
    const half = Math.floor(ZOOM / 2);
    g.drawImage(img, point.x - half, point.y - half, ZOOM, ZOOM, 0, 0, m, m);
    g.lineWidth = 2; g.strokeStyle = '#fff'; g.strokeRect(half * CELL, half * CELL, CELL, CELL);
    g.lineWidth = 1; g.strokeStyle = '#000'; g.strokeRect(half * CELL - 1.5, half * CELL - 1.5, CELL + 3, CELL + 3);
  }

  function pick() {
    if (!px) return;
    const { rgb, alpha } = pickAt(px.data, px.width, px.height, point.x, point.y, size);
    showPicked(rgb, alpha);
    history = pushHistory(history, hex(rgb));
    renderHistory();
    announce(`Picked ${hex(rgb).toUpperCase()}.`);
  }

  function showPicked(rgb: RGB, alpha = 255) {
    const row = (label: string, v: string) => h('div', { class: 'cp-val' }, h('span', null, v), copyButton(() => v, `Copy ${label}`));
    now.hidden = false;
    now.replaceChildren(
      h('div', { class: 'cp-chip', style: `background:${hex(rgb)};color:${isLight(rgb) ? '#1B1A17' : '#FBF9F4'}` }, alpha < 255 ? `${Math.round((alpha / 255) * 100)}%` : ''),
      h('div', { class: 'cp-vals' }, row('HEX', hex(rgb).toUpperCase()), row('RGB', rgbText(rgb)), row('HSL', hslText(rgb)),
        h('p', { class: 'muted', style: 'font-size:12px' }, `Pixel ${point.x}, ${point.y}${size > 1 ? `, averaged over ${size} × ${size}` : ''}`)));
  }

  function renderHistory() {
    histWrap.hidden = !history.length;
    hist.replaceChildren(...history.map((x) => {
      const rgb: RGB = [parseInt(x.slice(1, 3), 16), parseInt(x.slice(3, 5), 16), parseInt(x.slice(5, 7), 16)];
      return h('li', null, h('button', { type: 'button', style: `background:${x}`, 'aria-label': `Show ${x.toUpperCase()} again`, title: x.toUpperCase(), onclick: () => showPicked(rgb) }));
    }));
  }

  img.addEventListener('pointermove', (e) => showAt(toImage(e.clientX, e.clientY), e.pointerType === 'touch'));
  img.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { img.setPointerCapture(e.pointerId); showAt(toImage(e.clientX, e.clientY), true); } });
  img.addEventListener('pointerup', (e) => { showAt(toImage(e.clientX, e.clientY), e.pointerType === 'touch'); pick(); if (e.pointerType === 'touch') mag.hidden = true; });
  img.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') { mag.hidden = true; } });
  img.addEventListener('keydown', (e) => {
    if (!px) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); return; }
    const p = nudge(e.key, e.shiftKey, point, px.width, px.height);
    if (p) { e.preventDefault(); showAt(p); }
  });
  img.addEventListener('focus', () => { if (px) showAt(point); });
  img.addEventListener('blur', () => { mag.hidden = true; });

  const queue = imageQueue({ ctx, accept: ctx.meta.accepts!, multiple: false, label: 'Drop a photo or screenshot',
    onChange: (f) => { if (!f.length) { px = null; editor.hidden = true; } },
    onSelect: async (f) => {
      ctx.error(null);
      try {
        const loaded = await loadBitmap(f, { max: 2400 });
        img.width = loaded.width; img.height = loaded.height;
        img.getContext('2d', { willReadFrequently: true })!.drawImage(loaded.bitmap, 0, 0);
        px = bitmapPixels(loaded.bitmap);
        loaded.bitmap.close();
        stage.style.width = `min(100%, ${Math.round(Math.min(900, loaded.width))}px)`;
        point = { x: Math.floor(px.width / 2), y: Math.floor(px.height / 2) };
        editor.hidden = false; mark.hidden = true; mag.hidden = true;
        announce('Image ready. Move over it and click, or focus it and use the arrow keys.');
      } catch (e) { px = null; editor.hidden = true; ctx.error(e instanceof Error ? e.message : String(e)); }
    } });

  editor.append(
    field('Pick', segmented('Pick', [{ value: '1', label: '1 pixel' }, { value: '3', label: 'Average 3 × 3' }, { value: '5', label: 'Average 5 × 5' }], '1', (v) => { size = Number(v); })),
    stage, now, histWrap);
  root.classList.add('cp');
  root.append(h('style', null, CSS), ...[imageStyles()].filter(Boolean) as Node[], queue.el, editor);
  if (ctx.initialFiles.length) queue.add(ctx.initialFiles.slice(0, 1));
  return () => queue.destroy();
}
