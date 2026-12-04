/** Page picker used by extract, delete and pdf-to-jpg: a thumbnail grid kept in sync with a range box. */
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { h, input, button, field } from '../../../kit/dom';
import { pageGrid, itemsFor } from './pagegrid';
import { parseRanges, formatRanges } from './ranges';
import { pageSizes } from './pdfjs';

export interface PagePicker { el: HTMLElement; pages(): number[]; error(): string | null; destroy(): void }

export async function pagePicker(doc: PDFDocumentProxy, o: { label: string; initial?: 'all' | 'none'; onChange?(pages: number[]): void }): Promise<PagePicker> {
  const total = doc.numPages;
  const sizes = await pageSizes(doc);
  const items = itemsFor(total);
  const keyOf = (p: number) => items[p - 1].key;
  const pageOf = new Map(items.map((it) => [it.key, it.page]));
  let err: string | null = null;
  const status = h('p', { class: 'mono muted', style: 'font-size:14px', 'aria-live': 'polite' });
  const rangeIn = input({ placeholder: `For example 1-3,5,8-  (this PDF has ${total} pages)`, autocomplete: 'off', spellcheck: false });
  const grid = pageGrid({
    doc, sizes, mode: 'select', items, thumbWidth: 130,
    selected: o.initial === 'all' ? items.map((i) => i.key) : [],
    onChange: () => { rangeIn.value = formatRanges(current()); err = null; paint(); },
  });
  const current = () => Array.from(grid.selected()).map((k) => pageOf.get(k)!).sort((a, b) => a - b);
  const paint = () => {
    const pages = current();
    status.textContent = err || `${pages.length} of ${total} pages selected.`;
    status.style.color = err ? 'var(--err)' : '';
    o.onChange?.(pages);
  };
  rangeIn.addEventListener('input', () => {
    const v = rangeIn.value.trim();
    if (!v) { grid.setSelected([]); err = null; paint(); return; }
    const r = parseRanges(v, total, { unique: true });
    err = r.error || null;
    if (!r.error) grid.setSelected(r.pages.map(keyOf));
    paint();
  });
  const all = button('Select all', () => { grid.setSelected(items.map((i) => i.key)); rangeIn.value = formatRanges(current()); err = null; paint(); }, 'ghost', { class: 'btn--sm' });
  const none = button('Clear', () => { grid.setSelected([]); rangeIn.value = ''; err = null; paint(); }, 'ghost', { class: 'btn--sm' });
  const invert = button('Invert', () => { const s = grid.selected(); grid.setSelected(items.filter((i) => !s.has(i.key)).map((i) => i.key)); rangeIn.value = formatRanges(current()); err = null; paint(); }, 'ghost', { class: 'btn--sm' });
  if (o.initial === 'all') rangeIn.value = formatRanges(current());
  const el = h('div', { class: 'stack' },
    h('div', { class: 'toolbar' }, h('div', { style: 'flex:1 1 260px;min-width:0' }, field(o.label, rangeIn, 'Click pages to select them, or type ranges. Shift+click selects a run.')), h('div', { class: 'row' }, all, none, invert)),
    status, grid.el);
  paint();
  return { el, pages: current, error: () => err, destroy: () => grid.destroy() };
}
