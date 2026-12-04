/**
 * The tray: files that travel with you between tools. Stored in IndexedDB in this browser only.
 * Cleared on demand; capped so phones don't run out of storage.
 */
const DB = 'helpytools';
const STORE = 'tray';
export const TRAY_LIMIT_BYTES = 1_000_000_000;
const EVENT = 'helpytools:tray';

export interface TrayItem { id: string; file: File; addedAt: number; from?: string }

/** Stored shape: bytes rather than File objects, because Safari can refuse to store Blobs in some modes. */
interface StoredItem { id: string; name: string; type: string; lastModified: number; data: ArrayBuffer; addedAt: number; from?: string }
const toItem = (s: StoredItem): TrayItem => ({ id: s.id, addedAt: s.addedAt, from: s.from, file: new File([s.data], s.name, { type: s.type, lastModified: s.lastModified }) });

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { const db = req.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' }); };
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode);
    const s = t.objectStore(STORE);
    const r = fn(s);
    t.oncomplete = () => { db.close(); res(r ? (r as IDBRequest<T>).result : undefined); };
    t.onerror = () => { db.close(); rej(t.error); };
    t.onabort = () => { db.close(); rej(t.error); };
  });
}

const notify = () => { if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENT)); };

let lastAdded = 0;

export async function trayList(): Promise<TrayItem[]> {
  const all = (await tx<StoredItem[]>('readonly', (s) => s.getAll())) || [];
  return all.sort((a, b) => a.addedAt - b.addedAt).map(toItem);
}

export async function traySize(): Promise<number> {
  return (await trayList()).reduce((n, i) => n + i.file.size, 0);
}

/** Add files. Throws a friendly error when the tray would exceed the limit. */
export async function trayAdd(files: File[], from?: string): Promise<TrayItem[]> {
  const current = await traySize();
  const incoming = files.reduce((n, f) => n + f.size, 0);
  if (current + incoming > TRAY_LIMIT_BYTES) throw new Error('The tray holds up to 1 GB. Remove some files first.');
  // Strictly increasing, so files keep the order they were added even when two adds land in the same millisecond.
  const now = Math.max(Date.now(), lastAdded + 1);
  lastAdded = now + files.length - 1;
  const items = files.map((file, i) => ({ id: `${now}-${i}-${Math.random().toString(36).slice(2, 8)}`, file, addedAt: now + i, from }));
  const stored: StoredItem[] = await Promise.all(items.map(async (it) => ({ id: it.id, name: it.file.name, type: it.file.type, lastModified: it.file.lastModified, data: await it.file.arrayBuffer(), addedAt: it.addedAt, from })));
  await tx('readwrite', (s) => { stored.forEach((it) => s.put(it)); });
  notify();
  return items;
}

export async function trayRemove(id: string): Promise<void> {
  await tx('readwrite', (s) => s.delete(id));
  notify();
}

export async function trayClear(): Promise<void> {
  await tx('readwrite', (s) => s.clear());
  notify();
}

export function onTrayChange(fn: () => void): () => void {
  window.addEventListener(EVENT, fn);
  const onStorage = (e: StorageEvent) => { if (e.key === 'helpytools:tray-ping') fn(); };
  window.addEventListener('storage', onStorage);
  return () => { window.removeEventListener(EVENT, fn); window.removeEventListener('storage', onStorage); };
}

/** Hand-off: files chosen in the tray for the next tool page. Kept in sessionStorage as ids. */
const HANDOFF = 'helpytools:handoff';
export function setHandoff(ids: string[]): void { sessionStorage.setItem(HANDOFF, JSON.stringify(ids)); }
/** Like takeHandoff, but keeps the tray ids so the same files can be handed on again without being stored twice. */
export async function takeHandoffItems(): Promise<TrayItem[]> {
  const raw = sessionStorage.getItem(HANDOFF);
  if (!raw) return [];
  sessionStorage.removeItem(HANDOFF);
  let ids: string[] = [];
  try { ids = JSON.parse(raw); } catch { return []; }
  const items = await trayList();
  return ids.map((id) => items.find((i) => i.id === id)).filter((i): i is TrayItem => !!i);
}
export async function takeHandoff(): Promise<File[]> {
  const raw = sessionStorage.getItem(HANDOFF);
  if (!raw) return [];
  sessionStorage.removeItem(HANDOFF);
  let ids: string[] = [];
  try { ids = JSON.parse(raw); } catch { return []; }
  const items = await trayList();
  return ids.map((id) => items.find((i) => i.id === id)?.file).filter((f): f is File => !!f);
}
