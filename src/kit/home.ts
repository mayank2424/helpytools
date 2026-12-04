/**
 * Home page: the universal drop box (drop, choose or paste anything, see which tools fit) and the
 * "pick up where you left off" strip. Files only move into the tray (IndexedDB, this browser) when you pick a tool.
 */
import { h } from './dom';
import { formatBytes } from './format';
import { extOf, makeFile, matchesAccept } from './files';
import { loadIndex, toolsForAll } from './index-client';
import { trayAdd, setHandoff, takeHandoffItems } from './tray';
import { stepUrl } from './chain';
import { getRow, keyLabel } from './row';
import { iconSvg, type IconName } from '../data/icons';
import type { ClientTool } from '../tools/registry';

interface HomeData { recipes: { title: string; steps: string[] }[]; priority: string[] }
const SHOW = 6;

/**
 * Order the tools that fit: tools made for exactly this kind of file first (HEIC to JPG for a .heic),
 * then the editor's picks, and catch-all tools (checksums, zip) last.
 */
export function rankFits(fits: ClientTool[], files: { name: string; type?: string }[], priority: string[], first?: string): ClientTool[] {
  const score = (t: ClientTool) => {
    const a = t.a || [];
    if (!a.length) return -50;
    const hits = a.filter((x) => files.every((f) => matchesAccept(f, [x]))).length;
    const families = new Set(a.filter((x) => x.endsWith('/*')).map((x) => x.split('/')[0])).size;
    const p = priority.indexOf(t.s);
    return (t.s === first ? 1000 : 0) + (hits / a.length) * 25 + (p >= 0 ? 40 - Math.min(p, 30) : 0) - (families >= 3 ? 60 : 0);
  };
  return fits.map((t) => [t, score(t)] as const).sort((x, y) => y[1] - x[1]).map(([t]) => t);
}

const svg = (name: IconName, cls = 'ico') => { const s = document.createElement('span'); s.className = 'ico-wrap'; s.innerHTML = iconSvg(name, cls); return s; };

/** What a pasted string most likely is, for a direct suggestion. */
export function sniffText(t: string): { label: string; slug: string; ext: string; type: string } | null {
  const s = t.trim();
  if (/^eyJ[\w-]*\.[\w-]+\.[\w-]*$/.test(s)) return { label: 'a JSON Web Token', slug: 'jwt-decoder', ext: 'txt', type: 'text/plain' };
  if ((s.startsWith('{') || s.startsWith('[')) && s.length > 1) { try { JSON.parse(s); return { label: 'JSON', slug: 'json-formatter', ext: 'json', type: 'application/json' }; } catch { /* not JSON */ } }
  if (/^https?:\/\/\S+$/.test(s)) return { label: 'a link', slug: 'qr-code-generator', ext: 'txt', type: 'text/plain' };
  if (s.length >= 16 && s.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(s)) return { label: 'Base64', slug: 'base64', ext: 'txt', type: 'text/plain' };
  return null;
}

/**
 * `all` is for the /open page: it lists every tool that fits (no "see all" step) and picks up files handed over
 * from the home page.
 */
export function initHome(opts: { all?: boolean } = {}): void {
  const boxEl = document.querySelector<HTMLElement>('[data-home-drop]');
  const inputEl = document.querySelector<HTMLInputElement>('[data-home-input]');
  const idleEl = boxEl?.querySelector<HTMLElement>('[data-idle]');
  const resultEl = boxEl?.querySelector<HTMLElement>('[data-result]');
  if (!boxEl || !inputEl || !idleEl || !resultEl) { void renderBack(); return; }
  const box: HTMLElement = boxEl, input: HTMLInputElement = inputEl, idle: HTMLElement = idleEl, result: HTMLElement = resultEl;
  let data: HomeData = { recipes: [], priority: [] };
  try { data = JSON.parse(document.getElementById('home-data')?.textContent || '{}'); } catch { /* keep defaults */ }

  let current: File[] = [];
  // Tray ids of the current files when they came from a hand-off, so they are not stored a second time.
  let currentIds: string[] | null = null;
  let hint: ReturnType<typeof sniffText> = null;

  const reset = () => { current = []; currentIds = null; hint = null; result.hidden = true; result.replaceChildren(); idle.hidden = false; input.value = ''; };

  async function go(e: Event, url: string) {
    e.preventDefault();
    const a = e.currentTarget as HTMLAnchorElement;
    a.setAttribute('aria-busy', 'true');
    try {
      if (!currentIds) currentIds = (await trayAdd(current, 'home')).map((i) => i.id);
      setHandoff(currentIds);
    } catch (err) {
      // The tray is full or storage is blocked: open the tool anyway, the file can be dropped again there.
      console.warn(err);
    }
    location.href = url;
  }

  // On the full list page each row shows the tool's own card picture, small and quiet. It is loaded only there.
  let artOf: ((t: { slug: string; category: never; accepts?: string[] }) => string) | null = null;
  const picture = (t: ClientTool) => {
    if (!artOf) return svg(t.c as IconName, 'ico fit__ico');
    const box = h('span', { class: 'fit__art', 'aria-hidden': 'true', style: `--c: var(--cat-${t.c}); --c-soft: var(--cat-${t.c}-soft)` });
    box.innerHTML = artOf({ slug: t.s, category: t.c as never, accepts: t.a });
    return box;
  };
  const toolLink = (t: ClientTool) => h('li', null, h('a', { class: artOf ? 'fit fit--art' : 'fit', href: `/${t.s}`, onclick: (e: Event) => go(e, `/${t.s}`) },
    picture(t), h('span', { class: 'fit__text' }, h('span', { class: 'fit__name' }, t.n), h('span', { class: 'fit__desc' }, t.d))));

  async function show(files: File[], from: 'drop' | 'paste' | 'pick', ids: string[] | null = null) {
    if (!files.length) return;
    current = files;
    currentIds = ids;
    idle.hidden = true;
    result.hidden = false;
    result.replaceChildren(h('p', { class: 'muted' }, 'Looking for tools that fit…'));
    let fits: ClientTool[] = [];
    let index: ClientTool[] = [];
    try { [fits, index] = await Promise.all([toolsForAll(files), loadIndex()]); } catch { /* offline index: show the fallback */ }
    if (opts.all && !artOf) { try { artOf = (await import('../data/art')).toolArt as typeof artOf; } catch { /* keep the small icons */ } }
    const bySlug = new Map(index.map((t) => [t.s, t]));
    const fitSet = new Set(fits.map((t) => t.s));
    const recipes = data.recipes.filter((r) => fitSet.has(r.steps[0]) && r.steps.every((s) => bySlug.has(s))).slice(0, opts.all ? 6 : 2);
    const total = files.reduce((n, f) => n + f.size, 0);
    const kinds = Array.from(new Set(files.map((f) => (extOf(f.name) || f.type.split('/')[1] || 'file').toUpperCase())));
    const title = files.length === 1 ? files[0].name : `${files.length} files`;

    const head = h('div', { class: 'res__head' },
      svg('file', 'ico res__file'),
      h('div', { class: 'res__what' }, h('p', { class: 'res__name' }, title), h('p', { class: 'res__meta mono' }, `${kinds.slice(0, 4).join(', ')} · ${formatBytes(total)}${from === 'paste' ? ' · pasted' : ''}`)),
      h('button', { type: 'button', class: 'btn btn--ghost res__clear', onclick: () => { reset(); input.focus(); } }, 'Start over'));

    const parts: Node[] = [head];
    if (hint && bySlug.has(hint.slug) && !fitSet.has(hint.slug)) {
      const t = bySlug.get(hint.slug)!;
      parts.push(h('p', { class: 'res__hint' }, `This looks like ${hint.label}. `, h('a', { href: `/${t.s}` }, `Open ${t.n}`), ' and paste it there.'));
    }
    if (fits.length) {
      // Put the sniffed tool first, then the editor's order (tools.json is in registry order).
      fits = rankFits(fits, files, data.priority || [], hint?.slug);
      const limit = opts.all ? fits.length : SHOW;
      const list = h('ul', { class: 'res__fits' }, ...fits.slice(0, limit).map(toolLink));
      const label = h('p', { class: 'res__label mono' }, `${fits.length} ${fits.length === 1 ? 'tool fits' : 'tools fit'}`);
      parts.push(label);
      if (opts.all && fits.length > 8) {
        // Filter the long list by name, what it does, or a keyword.
        const find = h('input', { type: 'search', placeholder: `Filter these ${fits.length} tools`, 'aria-label': 'Filter the tools that fit', autocomplete: 'off', spellcheck: 'false', 'data-open-find': '' }) as HTMLInputElement;
        const none = h('p', { class: 'res__none', hidden: true }, 'No tool in this list matches. Try a shorter word.');
        const hay = fits.map((t) => `${t.n} ${t.d} ${(t.k || []).join(' ')}`.toLowerCase());
        find.addEventListener('input', () => {
          const words = find.value.toLowerCase().split(/\s+/).filter(Boolean);
          let shown = 0;
          Array.from(list.children).forEach((li, i) => { const ok = words.every((w) => hay[i].includes(w)); (li as HTMLElement).hidden = !ok; if (ok) shown++; });
          label.textContent = words.length ? `${shown} of ${fits.length} tools match` : `${fits.length} tools fit`;
          none.hidden = shown > 0;
        });
        parts.push(h('div', { class: 'openp__find', role: 'search' }, svg('filter', 'ico'), find), list, none);
      } else parts.push(list);
      if (fits.length > limit) {
        // The full list gets its own page, so this box never grows past the hero.
        const more = h('a', { class: 'btn btn--ghost btn--sm res__all', href: '/open', onclick: (e: Event) => go(e, '/open') }, `See all ${fits.length} tools`, h('span', { 'aria-hidden': 'true' }, ' →'));
        parts.push(more);
      }
    } else {
      parts.push(h('p', { class: 'res__none' }, 'No tool opens this kind of file yet. ', h('button', { type: 'button', class: 'linkish', 'data-open-palette': '' }, 'Search all tools'), ' or add it to the tray for later.'));
    }
    if (recipes.length) {
      parts.push(h('p', { class: 'res__label mono' }, 'Or run a chain'), h('ul', { class: 'res__recipes' }, ...recipes.map((r) => {
        const url = stepUrl(r.steps, 0);
        return h('li', null, h('a', { class: 'recipe', href: url, onclick: (e: Event) => go(e, url) },
          svg('chain', 'ico recipe__ico'),
          h('span', { class: 'recipe__text' }, h('span', { class: 'recipe__title' }, r.title), h('span', { class: 'recipe__steps mono' }, r.steps.map((s) => bySlug.get(s)?.n || s).join(' → ')))));
      })));
    }
    const add = h('button', { type: 'button', class: 'btn btn--ghost', onclick: async () => {
      try { await trayAdd(current, 'home'); add.textContent = 'In the tray'; add.disabled = true; (window as unknown as { helpytools?: { openTray?: () => void } }).helpytools?.openTray?.(); }
      catch (err) { add.textContent = err instanceof Error ? err.message : 'Could not add'; }
    } }, 'Add to tray');
    parts.push(h('div', { class: 'res__foot' }, add, h('span', { class: 'muted' }, 'Nothing has left this device.')));
    result.replaceChildren(...parts);
    result.querySelector<HTMLElement>('.fit, .res__clear')?.focus({ preventScroll: true });
  }

  input.addEventListener('change', () => { hint = null; show(Array.from(input.files || []), 'pick'); });

  // Drops on the box itself (drops elsewhere on the page are forwarded to the input by global.ts).
  let depth = 0;
  box.addEventListener('dragenter', (e) => { if (e.dataTransfer?.types.includes('Files')) { depth++; box.classList.add('is-over'); } });
  box.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) box.classList.remove('is-over'); });
  box.addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
  box.addEventListener('drop', (e) => {
    depth = 0; box.classList.remove('is-over');
    const files = Array.from(e.dataTransfer?.files || []);
    if (!files.length) return;
    e.preventDefault();
    hint = null;
    show(files, 'drop');
  });

  const fromText = (text: string) => {
    hint = sniffText(text);
    const ext = hint?.ext || 'txt';
    return makeFile(text, `pasted.${ext}`, hint?.type || 'text/plain');
  };

  // Paste anywhere on the page (outside fields), or with the Paste button.
  document.addEventListener('paste', (e) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.closest('input, textarea, [contenteditable]') || document.querySelector('dialog[open]'))) return;
    const files = Array.from(e.clipboardData?.files || []);
    const text = e.clipboardData?.getData('text/plain') || '';
    if (!files.length && !text.trim()) return;
    e.preventDefault();
    if (files.length) { hint = null; show(files.map((f, i) => (f.name && f.name !== 'image.png' ? f : makeFile(f, `pasted-${i + 1}.${extOf(f.name) || f.type.split('/')[1] || 'png'}`, f.type))), 'paste'); }
    else show([fromText(text)], 'paste');
    box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });

  box.querySelector('[data-home-paste]')?.addEventListener('click', async () => {
    try {
      if (navigator.clipboard && 'read' in navigator.clipboard) {
        const items = await navigator.clipboard.read();
        const files: File[] = [];
        for (const it of items) {
          const img = it.types.find((ty) => ty.startsWith('image/'));
          if (img) files.push(makeFile(await it.getType(img), `pasted-${files.length + 1}.${img.split('/')[1]}`, img));
        }
        if (files.length) { hint = null; return show(files, 'paste'); }
      }
      const text = await navigator.clipboard.readText();
      if (text.trim()) return show([fromText(text)], 'paste');
      flash('The clipboard is empty.');
    } catch {
      flash('Press ⌘V (Ctrl+V) to paste here.');
    }
  });

  function flash(msg: string) {
    const fine = box.querySelector<HTMLElement>('.dropbox__fine');
    if (!fine) return;
    const old = fine.innerHTML;
    fine.textContent = msg;
    setTimeout(() => { fine.innerHTML = old; }, 3000);
  }

  if (opts.all) void takeHandoffItems().then((items) => { if (items.length) void show(items.map((i) => i.file), 'pick', items.map((i) => i.id)); });
  renderBack();
}

/** Recent tools and the pinned row, for returning visitors. Hidden on a first visit. */
async function renderBack(): Promise<void> {
  const wrap = document.querySelector<HTMLElement>('[data-back]');
  const list = wrap?.querySelector<HTMLElement>('[data-back-list]');
  if (!wrap || !list) return;
  let recent: string[] = [];
  try { recent = JSON.parse(localStorage.getItem('helpytools:recent') || '[]'); } catch { recent = []; }
  const row = getRow();
  if (!row.length && !recent.length) return;
  let index: ClientTool[] = [];
  try { index = await loadIndex(); } catch { return; }
  const by = new Map(index.map((t) => [t.s, t]));
  const items: Node[] = [];
  row.forEach((s, i) => { const t = by.get(s); if (t) items.push(h('li', null, h('a', { class: 'chip back__chip', href: `/${s}` }, h('kbd', null, keyLabel(i)), t.n))); });
  recent.filter((s) => !row.includes(s)).slice(0, Math.max(0, 8 - items.length)).forEach((s) => {
    const t = by.get(s); if (t) items.push(h('li', null, h('a', { class: 'chip back__chip', href: `/${s}` }, svg(t.c as IconName, 'ico'), t.n)));
  });
  if (!items.length) return;
  list.replaceChildren(...items);
  wrap.hidden = false;
}
