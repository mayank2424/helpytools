/**
 * Your kit: up to nine pinned tools, opened with the number keys 1 to 9.
 * Stored in localStorage in this browser only.
 */
const KEY = 'helpytools:row';
export const ROW_MAX = 9;
const EVENT = 'helpytools:row';

export const ROW_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function getRow(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter((s) => typeof s === 'string').slice(0, ROW_MAX) : [];
  } catch { return []; }
}

function save(row: string[]) {
  try { localStorage.setItem(KEY, JSON.stringify(row.slice(0, ROW_MAX))); } catch { /* storage blocked */ }
  window.dispatchEvent(new CustomEvent(EVENT));
}

export const isPinned = (slug: string) => getRow().includes(slug);

/** Pin a tool. Returns false when the kit is full. */
export function pin(slug: string): boolean {
  const row = getRow();
  if (row.includes(slug)) return true;
  if (row.length >= ROW_MAX) return false;
  save([...row, slug]);
  return true;
}

export function unpin(slug: string): void { save(getRow().filter((s) => s !== slug)); }

export function move(slug: string, to: number): void {
  const row = getRow().filter((s) => s !== slug);
  row.splice(Math.max(0, Math.min(to, row.length)), 0, slug);
  save(row);
}

export function onRowChange(fn: () => void): () => void {
  window.addEventListener(EVENT, fn);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) fn(); };
  window.addEventListener('storage', onStorage);
  return () => { window.removeEventListener(EVENT, fn); window.removeEventListener('storage', onStorage); };
}

/** Which slot (0 based) does a key event address? null when it isn't a kit key or focus is in a field. */
export function slotForKey(e: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'target'>): number | null {
  if (e.metaKey || e.ctrlKey || e.altKey) return null;
  const t = e.target as HTMLElement | null;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return null;
  const i = ROW_KEYS.indexOf(e.key);
  return i >= 0 ? i : null;
}

export const keyLabel = (slot: number) => String(slot + 1);
