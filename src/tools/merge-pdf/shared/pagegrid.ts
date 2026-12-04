/**
 * Thumbnail grid of PDF pages. Two modes:
 *  - select: each page is a toggle button (Space or click; Shift+click selects a run).
 *  - organize: reorder by drag or arrow keys, rotate, duplicate, insert blank, delete.
 * Cards are kept by key and only re-ordered on change, so thumbnails are rendered once (lazily).
 */
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { h, announce } from '../../../kit/dom';
import { LazyThumbs } from './pdfjs';
import { sortable } from './sortable';
import { normRotation } from './geometry';

export interface PageItem {
  key: string;
  /** 1-based page in the source document; 0 is a blank page. */
  page: number;
  /** Extra rotation chosen by the user, clockwise degrees. */
  rotation: number;
}

export interface PageGridOptions {
  doc: PDFDocumentProxy;
  /** Visual size of each source page (index = page - 1), for aspect ratios. */
  sizes: { width: number; height: number }[];
  mode: 'select' | 'organize';
  items: PageItem[];
  selected?: Iterable<string>;
  onChange?(): void;
  /** Wording for the selected state, e.g. "Extract" or "Delete". */
  selectVerb?: string;
  thumbWidth?: number;
}

export interface PageGrid {
  el: HTMLElement;
  items(): PageItem[];
  setItems(items: PageItem[]): void;
  selected(): Set<string>;
  setSelected(keys: Iterable<string>): void;
  destroy(): void;
}

let seq = 0;
export const newKey = () => `p${++seq}`;
export const itemsFor = (count: number): PageItem[] => Array.from({ length: count }, (_, i) => ({ key: newKey(), page: i + 1, rotation: 0 }));

export function pageGrid(o: PageGridOptions): PageGrid {
  let items = [...o.items];
  const selected = new Set(o.selected || []);
  const thumbs = new LazyThumbs(o.thumbWidth || 150);
  const cards = new Map<string, { el: HTMLElement; canvas: HTMLCanvasElement | null; sheet: HTMLElement; label: HTMLElement; pick: HTMLElement }>();
  const help = h('p', { class: 'pdfx-sr', id: `pdfx-help-${seq}` }, o.mode === 'organize'
    ? 'Use the arrow keys to move this page. Home and End move it to the start or the end.'
    : 'Press Space or Enter to select or clear this page.');
  const el = h('div', { class: 'pdfx-grid', role: 'list', 'aria-label': 'Pages' });
  const wrap = h('div', { class: 'stack' }, help, el);
  let lastClicked: string | null = null;

  const sizeOf = (it: PageItem) => {
    const base = it.page > 0 ? o.sizes[it.page - 1] : (o.sizes[0] || { width: 612, height: 792 });
    return normRotation(it.rotation) % 180 === 0 ? base : { width: base.height, height: base.width };
  };

  function makeCard(it: PageItem) {
    const sheet = h('div', { class: `pdfx-sheet${it.page === 0 ? ' pdfx-sheet--blank' : ''}` });
    let canvas: HTMLCanvasElement | null = null;
    if (it.page > 0) {
      canvas = h('canvas', { 'aria-hidden': 'true' });
      sheet.append(canvas);
      thumbs.observe(canvas, o.doc, it.page);
    }
    const label = h('span', null);
    const check = o.mode === 'select' ? h('span', { class: 'pdfx-check', 'aria-hidden': 'true' }, '✓') : null;
    const pick = h('button', { type: 'button', class: 'pdfx-pick', 'aria-describedby': help.id }, sheet, h('span', { class: 'pdfx-label' }, label, check));
    const card = h('div', { class: 'pdfx-card', role: 'listitem', dataset: { key: it.key } }, pick);
    if (o.mode === 'select') {
      pick.addEventListener('click', (e) => toggle(it.key, (e as MouseEvent).shiftKey));
    } else {
      pick.setAttribute('data-drag-handle', '');
      pick.classList.add('pdfx-handle');
      const tool = (text: string, name: string, fn: () => void) => h('button', { type: 'button', class: 'pdfx-tool', 'aria-label': name, title: name, onclick: fn }, text);
      const idx = () => items.findIndex((x) => x.key === it.key);
      const pos = () => `page in position ${idx() + 1}`;
      card.append(h('div', { class: 'pdfx-tools' },
        tool('↺', 'Rotate left', () => { rotate(it.key, -90); announce(`Rotated ${pos()} left.`); }),
        tool('↻', 'Rotate right', () => { rotate(it.key, 90); announce(`Rotated ${pos()} right.`); }),
        tool('×', 'Delete page', () => { remove(it.key); }),
        tool('⧉', 'Duplicate page', () => { duplicate(it.key); }),
        tool('+', 'Insert a blank page after', () => { insertBlank(it.key); }),
      ));
    }
    const c = { el: card, canvas, sheet, label, pick };
    cards.set(it.key, c);
    return c;
  }

  function paintCard(it: PageItem, index: number) {
    const c = cards.get(it.key) || makeCard(it);
    const sz = sizeOf(it);
    c.sheet.style.aspectRatio = `${sz.width} / ${sz.height}`;
    if (c.canvas) {
      const r = normRotation(it.rotation);
      if (r % 180 === 0) {
        c.canvas.style.cssText = r ? 'transform: rotate(180deg)' : '';
      } else {
        // Canvas keeps its unrotated aspect; size it against the swapped sheet, then rotate around the centre.
        c.canvas.style.cssText = `position:absolute;left:50%;top:50%;width:${(sz.height / sz.width) * 100}%;height:${(sz.width / sz.height) * 100}%;transform:translate(-50%,-50%) rotate(${r}deg)`;
      }
    }
    const what = it.page === 0 ? 'Blank page' : `Page ${it.page}`;
    const rot = normRotation(it.rotation);
    c.label.textContent = o.mode === 'organize' ? `${index + 1}${it.page === 0 ? ' · blank' : it.page !== index + 1 ? ` · p${it.page}` : ''}${rot ? ` · ${rot}°` : ''}` : `${it.page}`;
    if (o.mode === 'select') {
      const on = selected.has(it.key);
      c.el.classList.toggle('is-selected', on);
      c.pick.setAttribute('aria-pressed', String(on));
      c.pick.setAttribute('aria-label', what);
    } else {
      c.pick.setAttribute('aria-label', `${what}, position ${index + 1} of ${items.length}${rot ? `, rotated ${rot} degrees` : ''}`);
      c.el.querySelector<HTMLButtonElement>('[aria-label="Delete page"]')!.disabled = items.length <= 1;
    }
    return c.el;
  }

  function render() {
    const keep = new Set(items.map((i) => i.key));
    for (const [k, c] of cards) if (!keep.has(k)) { c.el.remove(); cards.delete(k); }
    items.forEach((it, i) => {
      const node = paintCard(it, i);
      if (el.children[i] !== node) el.insertBefore(node, el.children[i] || null);
    });
  }

  function changed() { render(); o.onChange?.(); }

  function toggle(key: string, range: boolean) {
    if (range && lastClicked) {
      const a = items.findIndex((x) => x.key === lastClicked);
      const b = items.findIndex((x) => x.key === key);
      const on = !selected.has(key);
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) on ? selected.add(items[i].key) : selected.delete(items[i].key);
    } else {
      selected.has(key) ? selected.delete(key) : selected.add(key);
    }
    lastClicked = key;
    changed();
  }
  function rotate(key: string, by: number) {
    items = items.map((x) => (x.key === key ? { ...x, rotation: normRotation(x.rotation + by) } : x)); changed();
  }
  function remove(key: string) {
    if (items.length <= 1) return;
    const i = items.findIndex((x) => x.key === key);
    items = items.filter((x) => x.key !== key); changed();
    announce(`Deleted the page in position ${i + 1}. ${items.length} pages left.`);
    const next = items[Math.min(i, items.length - 1)];
    if (next) cards.get(next.key)?.pick.focus();
  }
  function duplicate(key: string) {
    const i = items.findIndex((x) => x.key === key);
    const copy = { ...items[i], key: newKey() };
    items = [...items.slice(0, i + 1), copy, ...items.slice(i + 1)]; changed();
    announce(`Duplicated. The copy is in position ${i + 2}.`);
  }
  function insertBlank(key: string) {
    const i = items.findIndex((x) => x.key === key);
    items = [...items.slice(0, i + 1), { key: newKey(), page: 0, rotation: 0 }, ...items.slice(i + 1)]; changed();
    announce(`Inserted a blank page in position ${i + 2}.`);
  }

  const stopSort = o.mode === 'organize' ? sortable({
    container: el,
    describe: (k) => { const it = items.find((x) => x.key === k); return it?.page ? `Page ${it.page}` : 'Blank page'; },
    onReorder: (keys) => { const by = new Map(items.map((x) => [x.key, x])); items = keys.map((k) => by.get(k)!); changed(); },
  }) : () => undefined;

  render();
  return {
    el: wrap,
    items: () => items,
    setItems: (next) => { items = [...next]; render(); },
    selected: () => new Set(selected),
    setSelected: (keys) => { selected.clear(); for (const k of keys) selected.add(k); render(); },
    destroy: () => { stopSort(); thumbs.destroy(); },
  };
}
