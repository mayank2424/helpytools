/** ⌘K palette: instant local search over every tool. Loaded on first open. */
import Fuse from 'fuse.js';
import { loadIndex } from './index-client';
import type { ClientTool } from '../tools/registry';
import { getRow, keyLabel } from './row';

const CAT: Record<string, string> = { pdf: 'PDF', image: 'Image', video: 'Video', audio: 'Audio', text: 'Text', ai: 'AI', dev: 'Developer', security: 'Security', social: 'Social', everyday: 'Everyday', mac: 'Mac', receipts: 'Receipts' };

let fuse: Fuse<ClientTool> | null = null;
let tools: ClientTool[] = [];

function recent(): string[] {
  try { return JSON.parse(localStorage.getItem('helpytools:recent') || '[]'); } catch { return []; }
}

export async function openPalette(query = ''): Promise<void> {
  const dlg = document.getElementById('palette') as HTMLDialogElement | null;
  if (!dlg) return;
  const inputEl = dlg.querySelector('input') as HTMLInputElement;
  const list = dlg.querySelector('[role=listbox]') as HTMLUListElement;
  const status = dlg.querySelector('[data-palette-status]') as HTMLElement;
  if (!dlg.open) dlg.showModal();
  inputEl.value = query;
  inputEl.focus();

  if (!fuse) {
    status.textContent = 'Loading tools';
    try { tools = await loadIndex(); } catch { status.textContent = 'Could not load the tool list. Check your connection.'; return; }
    fuse = new Fuse(tools, { keys: [{ name: 'n', weight: 3 }, { name: 'k', weight: 2 }, { name: 'd', weight: 1 }, { name: 'c', weight: 0.5 }], threshold: 0.38, ignoreLocation: true, minMatchCharLength: 1 });
  }

  let active = 0;
  let results: ClientTool[] = [];
  const bySlug = new Map(tools.map((t) => [t.s, t]));

  const render = () => {
    const q = inputEl.value.trim();
    if (q) results = fuse!.search(q, { limit: 40 }).map((r) => r.item);
    else {
      const row = getRow();
      const rec = recent().filter((s) => !row.includes(s));
      results = [...row, ...rec].map((s) => bySlug.get(s)).filter((t): t is ClientTool => !!t);
      if (!results.length) results = tools.slice(0, 12);
    }
    active = Math.min(active, Math.max(0, results.length - 1));
    const row = getRow();
    list.replaceChildren(...results.map((t, i) => {
      const li = document.createElement('li');
      li.id = `pal-${t.s}`; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', String(i === active));
      li.className = 'pal__item';
      li.style.setProperty('--c', `var(--cat-${t.c})`); li.style.setProperty('--c-soft', `var(--cat-${t.c}-soft)`);
      const slot = row.indexOf(t.s);
      li.innerHTML = '<span class="pal__name"></span><span class="pal__desc"></span><span class="pal__meta"></span>';
      (li.children[0] as HTMLElement).textContent = t.n;
      (li.children[1] as HTMLElement).textContent = t.d;
      (li.children[2] as HTMLElement).textContent = slot >= 0 ? keyLabel(slot) : CAT[t.c] || t.c;
      li.addEventListener('mousemove', () => { if (active !== i) { active = i; mark(); } });
      li.addEventListener('click', () => go(t));
      return li;
    }));
    inputEl.setAttribute('aria-activedescendant', results[active] ? `pal-${results[active].s}` : '');
    status.textContent = q ? (results.length ? `${results.length} ${results.length === 1 ? 'tool' : 'tools'}` : 'No tool matches. Try another word, like "shrink" or "convert".') : (getRow().length || recent().length ? 'Your kit and recent tools' : 'Start typing to search every tool');
  };
  const mark = () => {
    Array.from(list.children).forEach((c, i) => c.setAttribute('aria-selected', String(i === active)));
    inputEl.setAttribute('aria-activedescendant', results[active] ? `pal-${results[active].s}` : '');
    (list.children[active] as HTMLElement | undefined)?.scrollIntoView({ block: 'nearest' });
  };
  const go = (t: ClientTool) => { location.href = `/${t.s}`; };

  inputEl.oninput = () => { active = 0; render(); };
  inputEl.onkeydown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(results.length - 1, active + 1); mark(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, active - 1); mark(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (results[active]) go(results[active]); }
    else if (e.key === 'Escape') { e.preventDefault(); dlg.close(); }
  };
  dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); };
  render();
}
