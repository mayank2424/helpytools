/** Home page search: results drop down under the hero box as you type. Same ranking as the ⌘K palette. */
import type Fuse from 'fuse.js';
import type { ClientTool } from '../tools/registry';
import { loadIndex } from './index-client';

const CAT: Record<string, string> = { pdf: 'PDF', image: 'Image', video: 'Video', audio: 'Audio', text: 'Text', ai: 'AI', dev: 'Developer', security: 'Security', social: 'Social', everyday: 'Everyday', mac: 'Mac', receipts: 'Receipts' };
const LIMIT = 8;

export function initHomeSearch(): void {
  const box = document.querySelector<HTMLElement>('[data-home-search]');
  const input = box?.querySelector<HTMLInputElement>('input');
  const list = box?.querySelector<HTMLUListElement>('[role=listbox]');
  const status = box?.querySelector<HTMLElement>('[data-hs-status]');
  if (!box || !input || !list || !status) return;

  let fuse: Fuse<ClientTool> | null = null;
  let loading: Promise<void> | null = null;
  let results: ClientTool[] = [];
  let total = 0;
  let active = -1;

  const ready = () => (loading ??= Promise.all([import('fuse.js'), loadIndex()]).then(([m, tools]) => {
    fuse = new m.default(tools, { keys: [{ name: 'n', weight: 3 }, { name: 'k', weight: 2 }, { name: 'd', weight: 1 }, { name: 'c', weight: 0.5 }], threshold: 0.38, ignoreLocation: true, minMatchCharLength: 1 });
  }).catch(() => { loading = null; status.textContent = 'Could not load the tool list. Check your connection.'; }));

  const open = (on: boolean) => { list.hidden = !on; input.setAttribute('aria-expanded', String(on)); box.classList.toggle('is-open', on); };
  const mark = () => {
    Array.from(list.children).forEach((c, i) => c.setAttribute('aria-selected', String(i === active)));
    input.setAttribute('aria-activedescendant', active >= 0 && results[active] ? `hs-${results[active].s}` : '');
  };
  const go = (t: ClientTool) => { location.href = `/${t.s}`; };

  const render = () => {
    const q = input.value.trim();
    if (!q || !fuse) { results = []; open(false); status.textContent = ''; return; }
    const all = fuse.search(q, { limit: 60 }).map((r) => r.item);
    total = all.length;
    results = all.slice(0, LIMIT);
    active = results.length ? 0 : -1;
    const items = results.map((t, i) => {
      const li = document.createElement('li');
      li.id = `hs-${t.s}`; li.setAttribute('role', 'option'); li.className = 'hs__item';
      const name = document.createElement('span'); name.className = 'hs__name'; name.textContent = t.n;
      const desc = document.createElement('span'); desc.className = 'hs__desc'; desc.textContent = t.d;
      const cat = document.createElement('span'); cat.className = 'hs__cat mono'; cat.textContent = CAT[t.c] || t.c;
      li.append(name, desc, cat);
      li.addEventListener('mousemove', () => { if (active !== i) { active = i; mark(); } });
      li.addEventListener('mousedown', (e) => { e.preventDefault(); go(t); });
      return li;
    });
    if (total > LIMIT) {
      const more = document.createElement('li');
      more.className = 'hs__more'; more.setAttribute('role', 'presentation');
      const a = document.createElement('a'); a.href = `/search?q=${encodeURIComponent(q)}`; a.textContent = `See all ${total} matches`;
      more.appendChild(a);
      items.push(more);
    }
    if (!results.length) {
      const none = document.createElement('li'); none.className = 'hs__none'; none.setAttribute('role', 'presentation');
      none.textContent = 'No tool matches yet. Try another word, like "shrink" or "convert".';
      items.push(none);
    }
    list.replaceChildren(...items);
    open(true);
    mark();
    status.textContent = results.length ? `${total} ${total === 1 ? 'tool' : 'tools'} found` : 'No tools found';
  };

  input.addEventListener('focus', () => { void ready(); if (input.value.trim()) render(); });
  input.addEventListener('input', () => { void ready()?.then(render); });
  input.addEventListener('blur', () => open(false));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && results.length) { e.preventDefault(); active = (active + 1) % results.length; mark(); }
    else if (e.key === 'ArrowUp' && results.length) { e.preventDefault(); active = (active - 1 + results.length) % results.length; mark(); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      if (results[active]) go(results[active]);
      else if (input.value.trim()) location.href = `/search?q=${encodeURIComponent(input.value.trim())}`;
    } else if (e.key === 'Escape') { input.value = ''; render(); }
  });
  box.querySelectorAll<HTMLButtonElement>('[data-hs-try]').forEach((b) => b.addEventListener('click', () => {
    input.value = b.textContent || ''; input.focus(); void ready()?.then(render);
  }));
}

/**
 * Types example searches into the empty box, one after another, so the search shows what it can do.
 * Stops while you type, and stays still for people who prefer reduced motion.
 */
export function initSearchIdeas(): void {
  const input = document.querySelector<HTMLInputElement>('[data-hs-ideas]');
  if (!input || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let ideas: string[] = [];
  try { ideas = JSON.parse(input.dataset.hsIdeas || '[]'); } catch { return; }
  if (!ideas.length) return;
  const rest = input.placeholder;
  let idea = 0, at = 0, dir = 1, timer = 0;
  const tick = () => {
    if (input.value || document.hidden) { timer = window.setTimeout(tick, 600); return; }
    const text = ideas[idea];
    at += dir;
    input.placeholder = `Try “${text.slice(0, at)}”`;
    let wait = dir > 0 ? 55 : 22;
    if (dir > 0 && at >= text.length) { dir = -1; wait = 1700; }
    else if (dir < 0 && at <= 0) { dir = 1; idea = (idea + 1) % ideas.length; wait = 350; }
    timer = window.setTimeout(tick, wait);
  };
  timer = window.setTimeout(tick, 1600);
  input.addEventListener('input', () => { if (!input.value) input.placeholder = rest; });
  window.addEventListener('pagehide', () => window.clearTimeout(timer));
}

