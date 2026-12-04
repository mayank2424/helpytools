/**
 * Favourites: tools you starred, newest first. Unlike your kit (nine pinned tools on number keys) there is
 * room for many. Stored in localStorage in this browser only; bad stored values are dropped.
 */
const KEY = 'helpytools:favs';
const EVENT = 'helpytools:favs';
export const FAV_MAX = 60;
const SLUG = /^[a-z0-9-]{2,64}$/;

export function getFavs(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (!Array.isArray(v)) return [];
    return [...new Set(v.filter((s): s is string => typeof s === 'string' && SLUG.test(s)))].slice(0, FAV_MAX);
  } catch { return []; }
}

function save(list: string[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, FAV_MAX))); } catch { /* storage blocked */ }
  window.dispatchEvent(new CustomEvent(EVENT));
}

export const isFav = (slug: string) => getFavs().includes(slug);

/** Star or unstar a tool. Returns true when it is now a favourite. */
export function toggleFav(slug: string): boolean {
  const list = getFavs();
  if (list.includes(slug)) { save(list.filter((s) => s !== slug)); return false; }
  save([slug, ...list]);
  return true;
}

export function onFavsChange(fn: () => void): () => void {
  window.addEventListener(EVENT, fn);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) fn(); };
  window.addEventListener('storage', onStorage);
  return () => { window.removeEventListener(EVENT, fn); window.removeEventListener('storage', onStorage); };
}
