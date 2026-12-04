/**
 * Reorder a list of elements by dragging (mouse anywhere on the item, touch and pen on the handle only so the page
 * can still scroll) and by keyboard on the handle (arrow keys, Home, End). Calls onReorder with the new order of keys.
 */
import { announce } from '../../../kit/dom';

export interface SortableOptions {
  container: HTMLElement;
  /** Items are direct children with data-key. */
  onReorder(keys: string[], movedKey: string): void;
  /** Accessible name for an item, e.g. "Page 3", used in announcements. */
  describe(key: string): string;
}

export function sortable(o: SortableOptions): () => void {
  const { container } = o;
  const items = () => Array.from(container.children).filter((c): c is HTMLElement => c instanceof HTMLElement && !!c.dataset.key);
  const keys = () => items().map((i) => i.dataset.key!);

  let drag: { el: HTMLElement; id: number; x: number; y: number; started: boolean; before: string } | null = null;

  const onDown = (e: PointerEvent) => {
    const t = e.target as HTMLElement;
    const item = t.closest<HTMLElement>('[data-key]');
    if (!item || item.parentElement !== container) return;
    if (e.button !== 0) return;
    const onHandle = !!t.closest('[data-drag-handle]');
    if (e.pointerType !== 'mouse' && !onHandle) return;
    if (!onHandle && t.closest('button, input, select, textarea, a, label')) return;
    drag = { el: item, id: e.pointerId, x: e.clientX, y: e.clientY, started: false, before: keys().join('|') };
  };
  const onMove = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.started) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.started = true;
      drag.el.classList.add('is-dragging');
      try { drag.el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    }
    e.preventDefault();
    const over = items().find((it) => {
      if (it === drag!.el) return false;
      const r = it.getBoundingClientRect();
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    });
    if (!over) return;
    const list = items();
    const from = list.indexOf(drag.el);
    const to = list.indexOf(over);
    container.insertBefore(drag.el, from < to ? over.nextSibling : over);
  };
  const onUp = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (!d.started) return;
    d.el.classList.remove('is-dragging');
    const now = keys();
    if (now.join('|') !== d.before) {
      o.onReorder(now, d.el.dataset.key!);
      announce(`${o.describe(d.el.dataset.key!)} moved to position ${now.indexOf(d.el.dataset.key!) + 1} of ${now.length}.`);
    }
  };
  const onKey = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement;
    if (!t.matches('[data-drag-handle]')) return;
    const item = t.closest<HTMLElement>('[data-key]');
    if (!item) return;
    const list = keys();
    const from = list.indexOf(item.dataset.key!);
    let to = from;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = from - 1;
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = from + 1;
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = list.length - 1;
    else return;
    e.preventDefault();
    if (to < 0 || to >= list.length || to === from) return;
    const [k] = list.splice(from, 1);
    list.splice(to, 0, k);
    o.onReorder(list, k);
    announce(`${o.describe(k)} moved to position ${to + 1} of ${list.length}.`);
    // The caller re-renders; put focus back on the moved item's handle.
    requestAnimationFrame(() => container.querySelector<HTMLElement>(`[data-key="${CSS.escape(k)}"] [data-drag-handle]`)?.focus());
  };
  container.addEventListener('pointerdown', onDown);
  container.addEventListener('pointermove', onMove);
  container.addEventListener('pointerup', onUp);
  container.addEventListener('pointercancel', onUp);
  container.addEventListener('keydown', onKey);
  return () => {
    container.removeEventListener('pointerdown', onDown);
    container.removeEventListener('pointermove', onMove);
    container.removeEventListener('pointerup', onUp);
    container.removeEventListener('pointercancel', onUp);
    container.removeEventListener('keydown', onKey);
  };
}

/** Move an item inside an array (returns a new array). */
export function moveItem<T>(arr: T[], from: number, to: number): T[] {
  const out = [...arr];
  const [x] = out.splice(from, 1);
  out.splice(Math.max(0, Math.min(out.length, to)), 0, x);
  return out;
}
