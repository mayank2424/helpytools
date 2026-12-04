/**
 * Runs on every page: theme toggle, navigation, ⌘K palette, your kit (list and keys), the tray, drop anywhere,
 * recent tools and the service worker. Kept small; the palette and tray load on first use.
 */
import { getRow, onRowChange, slotForKey, unpin, keyLabel } from './row';
import { withRef } from '../data/apps';
import { initNav } from './nav';
import { setupInstall } from './install';
import { getFavs, onFavsChange } from './favs';
import { isEnabled, setEnabled, onProgressChange, getProgress } from './progress';
import { onTrayChange, trayList } from './tray';

const $ = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel);

// Theme ------------------------------------------------------------------------------------------
type Theme = 'system' | 'light' | 'warm' | 'dark';
const THEMES: Theme[] = ['system', 'light', 'warm', 'dark'];

/** Theme: match the device, light, warm or dark. The theme buttons open a small menu; without popover support they cycle. */
function setupTheme() {
  const btns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]'));
  const menu = document.getElementById('theme-menu') as (HTMLElement & { showPopover?: () => void; hidePopover?: () => void }) | null;
  if (!btns.length) return;
  const saved = (): Theme => { const t = document.documentElement.dataset.theme; return t === 'light' || t === 'warm' || t === 'dark' ? t : 'system'; };
  const NAMES: Record<Theme, string> = { system: 'matches your device', light: 'light', warm: 'warm', dark: 'dark' };
  const paint = () => {
    const t = saved();
    btns.forEach((b) => { b.setAttribute('aria-label', `Theme: ${NAMES[t]}. Change theme`); b.setAttribute('aria-haspopup', 'menu'); });
    menu?.querySelectorAll<HTMLElement>('[data-set-theme]').forEach((m) => m.setAttribute('aria-checked', String(m.dataset.setTheme === t)));
  };
  const apply = (t: Theme) => {
    if (t === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
    try { localStorage.setItem('helpytools:theme', t); } catch { /* ignore */ }
    paint();
  };
  const canPop = !!menu && typeof menu.showPopover === 'function';
  btns.forEach((b) => b.addEventListener('click', () => {
    if (!canPop || !menu) { change(THEMES[(THEMES.indexOf(saved()) + 1) % THEMES.length]); return; }
    (b.closest('dialog') as HTMLDialogElement | null)?.close();
    const r = b.getBoundingClientRect();
    menu.style.top = `${Math.min(r.bottom + 8, innerHeight - 220)}px`;
    menu.style.left = `${Math.max(8, Math.min(r.right - 200, innerWidth - 208))}px`;
    menu.showPopover!();
    (menu.querySelector('[aria-checked="true"]') as HTMLElement | null)?.focus();
  }));
  const change = (t: Theme) => {
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (doc.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) doc.startViewTransition(() => apply(t));
    else apply(t);
  };
  menu?.querySelectorAll<HTMLButtonElement>('[data-set-theme]').forEach((m) => m.addEventListener('click', () => { menu.hidePopover?.(); change(m.dataset.setTheme as Theme); }));
  menu?.addEventListener('keydown', (e) => {
    const items = Array.from(menu.querySelectorAll<HTMLButtonElement>('[data-set-theme]'));
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus(); }
  });
  paint();
}

// Palette ----------------------------------------------------------------------------------------
let paletteMod: Promise<typeof import('./palette')> | null = null;
const openPalette = (query = '') => { paletteMod ??= import('./palette'); paletteMod.then((m) => m.openPalette(query)); };

function setupPalette() {
  document.addEventListener('click', (e) => { if ((e.target as HTMLElement)?.closest?.('[data-open-palette]')) openPalette(); });
  // Ask Helpy loads on first open.
  // On the home page the chat is the page itself, so Ask Helpy jumps there instead of opening the side panel.
  document.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement)?.closest?.('[data-ask-toggle]');
    if (!b) return;
    if (!b.closest('[data-ask]') && document.querySelector('[data-chat]')) {
      void import('./home-chat').then((m) => { if (document.documentElement.dataset.home === 'chat') m.setHomeMode('classic'); else m.focusHomeChat(); });
      return;
    }
    void import('./ask-ui').then((m) => m.toggleAsk());
  });
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); return; }
    const t = e.target as HTMLElement;
    const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
    if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey) { e.preventDefault(); const hs = document.documentElement.dataset.home === 'chat' ? document.querySelector<HTMLElement>('[data-chat-q]') : document.querySelector<HTMLInputElement>('[data-home-search] input'); if (hs) hs.focus(); else openPalette(); }
  });
}

// Your kit ---------------------------------------------------------------------------------------
interface Named { s: string; n: string; c: string }
let names: Record<string, Named> | null = null;
async function toolNames(): Promise<Record<string, Named>> {
  if (names) return names;
  const { loadIndex } = await import('./index-client');
  const idx = await loadIndex();
  names = Object.fromEntries(idx.map((t: Named) => [t.s, t]));
  return names;
}

async function renderRow() {
  const lists = Array.from(document.querySelectorAll<HTMLElement>('[data-row-list]'));
  const empties = Array.from(document.querySelectorAll<HTMLElement>('[data-row-empty]'));
  if (!lists.length) return;
  const row = getRow();
  lists.forEach((l) => { l.hidden = row.length === 0; });
  empties.forEach((e) => { e.hidden = row.length > 0; });
  document.querySelectorAll<HTMLElement>('[data-kit-group]').forEach((g) => { g.hidden = row.length === 0; });
  if (!row.length) { lists.forEach((l) => l.replaceChildren()); return; }
  const map = await toolNames().catch(() => ({} as Record<string, Named>));
  lists.forEach((list) => list.replaceChildren(...row.map((slug, i) => {
    const name = map[slug]?.n || slug;
    const cat = map[slug]?.c;
    const li = document.createElement('li');
    li.className = 'kitkey';
    const a = document.createElement('a');
    a.href = `/${slug}`; a.className = 'side__item kitkey__a';
    if (location.pathname === `/${slug}`) a.setAttribute('aria-current', 'page');
    const dot = document.createElement('span'); dot.className = 'side__dot'; dot.setAttribute('aria-hidden', 'true');
    if (cat) dot.style.setProperty('--c', `var(--cat-${cat})`);
    const t = document.createElement('span'); t.className = 'kitkey__t'; t.textContent = name;
    const n = document.createElement('kbd'); n.className = 'kitkey__n'; n.textContent = keyLabel(i);
    n.setAttribute('aria-label', `key ${keyLabel(i)}`);
    a.append(dot, t, n);
    const rm = document.createElement('button');
    rm.type = 'button'; rm.className = 'kitkey__x'; rm.textContent = '×';
    rm.setAttribute('aria-label', `Unpin ${name}`);
    rm.addEventListener('click', () => unpin(slug));
    li.append(a, rm);
    return li;
  })));
}

/** Badge next to every "Pinned" link: pinned tools plus favourites, counted once each. */
function setupPinnedCount() {
  const paint = () => {
    const n = new Set([...getRow(), ...getFavs()]).size;
    document.querySelectorAll<HTMLElement>('[data-pinned-count]').forEach((el) => { el.textContent = String(n); el.hidden = n === 0; });
  };
  onRowChange(paint);
  onFavsChange(paint);
  paint();
}

/** Every "Levels and badges" switch. Turning it off also forgets what was counted. */
function setupGameSwitch() {
  const boxes = Array.from(document.querySelectorAll<HTMLInputElement>('[data-game-switch]'));
  const paint = () => {
    const on = isEnabled();
    boxes.forEach((b) => { b.checked = on; });
    document.documentElement.toggleAttribute('data-game-off', !on);
    // The level chip in the sidebar shows once the first job is done.
    const p = getProgress();
    const prevAt = 3 * (p.level - 1) ** 2;
    document.querySelectorAll<HTMLElement>('[data-side-level]').forEach((chip) => {
      chip.hidden = !on || p.jobs === 0;
      chip.setAttribute('aria-label', `Level ${p.level}, ${p.jobs} ${p.jobs === 1 ? 'job' : 'jobs'} done. Open your progress.`);
      chip.querySelector('[data-side-lvl]')!.textContent = String(p.level);
      chip.querySelector('[data-side-lvlname]')!.textContent = `Level ${p.level} · ${p.jobs} ${p.jobs === 1 ? 'job' : 'jobs'}`;
      (chip.querySelector('[data-side-lvlfill]') as HTMLElement).style.width = `${Math.round(((p.jobs - prevAt) / (p.nextAt - prevAt)) * 100)}%`;
    });
  };
  boxes.forEach((b) => b.addEventListener('change', () => setEnabled(b.checked)));
  onProgressChange(paint);
  paint();
}

function setupRow() {
  renderRow();
  onRowChange(renderRow);
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return;
    const slot = slotForKey(e);
    if (slot === null) return;
    const slug = getRow()[slot];
    if (!slug) return;
    e.preventDefault();
    location.href = `/${slug}`;
  });
}

// Tray -------------------------------------------------------------------------------------------
let trayMod: Promise<typeof import('./tray-ui')> | null = null;
const openTray = () => { trayMod ??= import('./tray-ui'); trayMod.then((m) => m.openTray()); };

async function renderTrayButton() {
  const btns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tray-open]'));
  if (!btns.length) return;
  let n = 0;
  try { n = (await trayList()).length; } catch { n = 0; }
  btns.forEach((btn) => {
    const c = btn.querySelector<HTMLElement>('[data-tray-count]');
    if (c) { c.textContent = n > 99 ? '99+' : String(n); c.hidden = n === 0; }
    btn.setAttribute('aria-label', n ? `Open the tray, ${n} ${n === 1 ? 'file' : 'files'}` : 'Open the tray (empty)');
  });
}

/**
 * Links that tools build while you use them (docs, maps, share buttons) get the same ?ref=helpytools tag as the
 * fixed links in the layout. Tagged just before use, so hover, middle click and "copy link" carry it too.
 */
function setupOutboundRef() {
  const tag = (e: Event) => {
    const a = (e.target as HTMLElement | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!a || a.hasAttribute('download')) return;
    const raw = a.getAttribute('href') || '';
    if (!/^https?:\/\//i.test(raw)) return;
    const next = withRef(raw);
    if (next !== raw) a.setAttribute('href', next);
  };
  for (const type of ['pointerover', 'pointerdown', 'focusin', 'click', 'auxclick', 'contextmenu']) document.addEventListener(type, tag, true);
}

function setupTray() {
  document.querySelectorAll('[data-tray-open]').forEach((b) => b.addEventListener('click', openTray));
  renderTrayButton();
  onTrayChange(renderTrayButton);
  // Drop anywhere: on a tool page, files go to the tool's drop zone; elsewhere they go to the tray.
  let depth = 0;
  const veil = $('#drop-veil');
  const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types || []).includes('Files');
  // The veil must always go away: drop zones that handle a drop themselves stop it from reaching window, so the
  // reset listens in the capture phase, and a short watchdog hides it once dragover stops (drag cancelled or left).
  let watchdog = 0;
  const hideVeil = () => { depth = 0; window.clearTimeout(watchdog); if (veil) veil.hidden = true; };
  window.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; depth++; if (veil) veil.hidden = false; });
  window.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) hideVeil(); });
  window.addEventListener('dragover', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    window.clearTimeout(watchdog);
    watchdog = window.setTimeout(hideVeil, 400);
  });
  window.addEventListener('drop', hideVeil, true);
  window.addEventListener('dragend', hideVeil, true);
  window.addEventListener('drop', async (e) => {
    if (!hasFiles(e) || (e.target as HTMLElement)?.closest?.('[data-drop]')) return;
    e.preventDefault();
    const files = Array.from(e.dataTransfer?.files || []);
    if (!files.length) return;
    const zoneInput = document.querySelector<HTMLInputElement>('[data-drop] input[type=file]');
    if (zoneInput && typeof DataTransfer !== 'undefined') {
      const dt = new DataTransfer();
      files.forEach((f) => dt.items.add(f));
      zoneInput.files = dt.files;
      zoneInput.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    const { trayAdd } = await import('./tray');
    try { await trayAdd(files, 'drop'); openTray(); } catch (err) { alert(err instanceof Error ? err.message : String(err)); }
  });
}

// Recent tools -----------------------------------------------------------------------------------
function trackRecent() {
  const slug = document.body.dataset.tool;
  if (!slug) return;
  try {
    const r = JSON.parse(localStorage.getItem('helpytools:recent') || '[]').filter((s: string) => s !== slug);
    localStorage.setItem('helpytools:recent', JSON.stringify([slug, ...r].slice(0, 8)));
  } catch { /* ignore */ }
}

// Service worker ---------------------------------------------------------------------------------
function setupSW() {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => undefined));
}

// ⌘O opens a file from anywhere: the tool's own picker or the home page's drop box.
function setupOpenShortcut() {
  document.addEventListener('keydown', (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'o' || document.querySelector('dialog[open]')) return;
    const input = document.querySelector<HTMLInputElement>('[data-drop] input[type=file], [data-open-target] input[type=file]');
    if (!input) return;
    e.preventDefault();
    input.click();
  });
}

setupTheme();
initNav();
setupPalette();
setupRow();
setupPinnedCount();
setupGameSwitch();
setupInstall();
setupTray();
setupOutboundRef();
setupOpenShortcut();
trackRecent();
setupSW();

// Expose for tool pages and tests.
(window as unknown as { helpytools: object }).helpytools = { openPalette, openTray };
