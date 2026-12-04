/**
 * One page at a time, large, with an overlay for boxes (signatures, crop area, redactions).
 * Box coordinates are in visual PDF points with the origin at the TOP-LEFT of the displayed page.
 * Boxes move by drag or arrow keys, resize by the corner grip or Shift+arrow keys, and delete with Delete.
 */
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { h, button, announce, select, debounce } from '../../../kit/dom';
import { renderPage } from './pdfjs';

export interface StageBox {
  id: string;
  page: number;
  x: number; y: number; w: number; h: number;
  kind: 'sign' | 'crop' | 'redact';
  /** Image shown inside (signatures). */
  img?: string;
  label: string;
  /** Small caption under the box, e.g. a date. */
  caption?: string;
  keepAspect?: boolean;
  /** Crop boxes cannot be removed. */
  fixed?: boolean;
  /** Free reference for the tool, e.g. which signature this box shows. */
  ref?: string;
}

export interface StageOptions {
  doc: PDFDocumentProxy;
  sizes: { width: number; height: number }[];
  /** Pointer drag on empty space draws a new box. */
  drawMode?: () => boolean;
  onDraw?(page: number, r: { x: number; y: number; w: number; h: number }): void;
  onChange?(): void;
  onPage?(page: number): void;
  maxWidth?: number;
}

export interface Stage {
  el: HTMLElement;
  page(): number;
  setPage(n: number): void;
  boxes: StageBox[];
  redraw(): void;
  /** Visual size in points of a page. */
  size(page?: number): { width: number; height: number };
  destroy(): void;
}

let ids = 0;
export const boxId = () => `b${++ids}`;

export function pageStage(o: StageOptions): Stage {
  let current = 1;
  let scale = 1;
  const boxes: StageBox[] = [];
  const canvas = h('canvas', { role: 'img', 'aria-label': 'Page 1 preview' });
  const layer = h('div', { class: 'pdfx-layer' });
  const stageEl = h('div', { class: 'pdfx-stage' }, canvas, layer);
  const total = o.doc.numPages;
  const pageSel = select(Array.from({ length: total }, (_, i) => ({ value: String(i + 1), label: `Page ${i + 1} of ${total}` })), '1', (v) => setPage(Number(v)));
  pageSel.setAttribute('aria-label', 'Page');
  const prev = button('Previous', () => setPage(current - 1), 'ghost', { class: 'btn--sm' });
  const next = button('Next', () => setPage(current + 1), 'ghost', { class: 'btn--sm' });
  const pager = h('div', { class: 'pdfx-pager' }, prev, pageSel, next);
  const el = h('div', { class: 'stack' }, total > 1 ? pager : null, stageEl);
  let renderToken = 0;

  const size = (p = current) => o.sizes[p - 1] || { width: 612, height: 792 };

  async function draw() {
    const token = ++renderToken;
    const avail = Math.min(o.maxWidth || 760, Math.max(200, el.clientWidth || 600));
    const sz = size();
    // Fit the page into the available width, and keep tall pages within about 80% of the viewport height.
    const maxH = Math.max(320, Math.round((typeof innerHeight === 'number' ? innerHeight : 900) * 0.8));
    const width = Math.min(avail, (maxH * sz.width) / sz.height);
    stageEl.style.width = `${width}px`;
    scale = width / sz.width;
    const off = document.createElement('canvas');
    try {
      await renderPage(o.doc, current, { width, canvas: off });
    } catch { return; }
    if (token !== renderToken) return;
    canvas.width = off.width; canvas.height = off.height;
    canvas.getContext('2d')!.drawImage(off, 0, 0);
    canvas.setAttribute('aria-label', `Page ${current} preview`);
    paintBoxes();
  }

  function paintBoxes() {
    layer.replaceChildren();
    for (const b of boxes.filter((x) => x.page === current)) layer.append(boxEl(b));
  }

  function boxEl(b: StageBox) {
    const d = h('div', {
      class: `pdfx-box pdfx-box--${b.kind}`, tabindex: '0', role: 'group',
      'aria-label': `${b.label}. Arrow keys move it, Shift with arrow keys resizes it${b.fixed ? '' : ', Delete removes it'}.`,
      dataset: { box: b.id },
    });
    place(d, b);
    if (b.img) d.append(h('img', { src: b.img, alt: '' }));
    if (b.caption) d.append(h('span', { class: 'pdfx-box__text' }, b.caption));
    const grip = h('span', { class: 'pdfx-box__grip', 'aria-hidden': 'true' });
    d.append(grip);
    if (!b.fixed) d.append(h('button', { type: 'button', class: 'pdfx-box__x', 'aria-label': `Remove ${b.label}`, onclick: (e: Event) => { e.stopPropagation(); removeBox(b.id); } }, '×'));
    // Drag to move or resize.
    d.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('.pdfx-box__x')) return;
      e.preventDefault(); e.stopPropagation();
      d.focus();
      const resize = e.target === grip;
      const sx = e.clientX, sy = e.clientY;
      const start = { ...b };
      d.setPointerCapture(e.pointerId);
      const move = (ev: PointerEvent) => {
        const dx = (ev.clientX - sx) / scale, dy = (ev.clientY - sy) / scale;
        if (resize) {
          let w = Math.max(8, start.w + dx), hh = Math.max(8, start.h + dy);
          if (b.keepAspect) hh = (w * start.h) / start.w;
          b.w = w; b.h = hh;
        } else { b.x = start.x + dx; b.y = start.y + dy; }
        clamp(b); place(d, b);
      };
      const up = () => { d.removeEventListener('pointermove', move); d.removeEventListener('pointerup', up); d.removeEventListener('pointercancel', up); o.onChange?.(); };
      d.addEventListener('pointermove', move); d.addEventListener('pointerup', up); d.addEventListener('pointercancel', up);
    });
    d.addEventListener('keydown', (e) => {
      const step = 4;
      const k = e.key;
      if ((k === 'Delete' || k === 'Backspace') && !b.fixed) { e.preventDefault(); removeBox(b.id); return; }
      const dir = k === 'ArrowLeft' ? [-1, 0] : k === 'ArrowRight' ? [1, 0] : k === 'ArrowUp' ? [0, -1] : k === 'ArrowDown' ? [0, 1] : null;
      if (!dir) return;
      e.preventDefault();
      if (e.shiftKey) {
        b.w = Math.max(8, b.w + dir[0] * step);
        b.h = b.keepAspect ? (b.w * b.h) / Math.max(1, b.w - dir[0] * step) : Math.max(8, b.h + dir[1] * step);
      } else { b.x += dir[0] * step; b.y += dir[1] * step; }
      clamp(b); place(d, b); o.onChange?.();
    });
    return d;
  }

  function clamp(b: StageBox) {
    const sz = size(b.page);
    b.w = Math.min(b.w, sz.width); b.h = Math.min(b.h, sz.height);
    b.x = Math.max(0, Math.min(sz.width - b.w, b.x));
    b.y = Math.max(0, Math.min(sz.height - b.h, b.y));
  }

  function place(d: HTMLElement, b: StageBox) {
    d.style.left = `${b.x * scale}px`; d.style.top = `${b.y * scale}px`;
    d.style.width = `${b.w * scale}px`; d.style.height = `${b.h * scale}px`;
  }

  function removeBox(id: string) {
    const i = boxes.findIndex((x) => x.id === id);
    if (i < 0) return;
    const [b] = boxes.splice(i, 1);
    paintBoxes(); o.onChange?.();
    announce(`Removed ${b.label}.`);
  }

  // Draw new boxes on empty space.
  layer.addEventListener('pointerdown', (e) => {
    if (e.target !== layer || !o.drawMode?.()) return;
    e.preventDefault();
    const r = layer.getBoundingClientRect();
    const x0 = (e.clientX - r.left) / scale, y0 = (e.clientY - r.top) / scale;
    const ghost = h('div', { class: 'pdfx-box pdfx-box--redact', style: 'pointer-events:none' });
    layer.append(ghost);
    layer.setPointerCapture(e.pointerId);
    let rect = { x: x0, y: y0, w: 0, h: 0 };
    const move = (ev: PointerEvent) => {
      const x1 = (ev.clientX - r.left) / scale, y1 = (ev.clientY - r.top) / scale;
      rect = { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) };
      place(ghost, { ...rect, id: '', page: current, kind: 'redact', label: '' });
    };
    const up = () => {
      layer.removeEventListener('pointermove', move); layer.removeEventListener('pointerup', up); layer.removeEventListener('pointercancel', up);
      ghost.remove();
      if (rect.w > 3 && rect.h > 3) o.onDraw?.(current, rect);
    };
    layer.addEventListener('pointermove', move); layer.addEventListener('pointerup', up); layer.addEventListener('pointercancel', up);
  });
  layer.dataset.draw = String(!!o.drawMode?.());

  function setPage(n: number) {
    current = Math.max(1, Math.min(total, n));
    pageSel.value = String(current);
    prev.disabled = current <= 1; next.disabled = current >= total;
    o.onPage?.(current);
    if (lastW || !ro) void draw();
  }

  let lastW = 0;
  const redrawSoon = debounce(() => void draw(), 150);
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver((entries) => {
    const w = Math.round(entries[0].contentRect.width);
    // Draw on the next frame: resizing inside the observer callback makes WebKit log a ResizeObserver loop error.
    if (w && Math.abs(w - lastW) > 4) { const first = !lastW; lastW = w; requestAnimationFrame(() => { if (first) void draw(); else redrawSoon(); }); }
  }) : null;
  ro?.observe(el);
  setPage(1);

  return {
    el,
    page: () => current,
    setPage,
    boxes,
    redraw: () => { layer.dataset.draw = String(!!o.drawMode?.()); paintBoxes(); },
    size,
    destroy: () => { ro?.disconnect(); },
  };
}
