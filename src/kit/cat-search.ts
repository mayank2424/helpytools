/**
 * Search inside one section page: filters the tool cards already on the page as you type.
 * Every word must match the tool's name, summary, keywords or formats. The query is kept in ?q= so it can be shared.
 */
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const words = (q: string) => fold(q).split(/[^a-z0-9.+#]+/).map((w) => w.replace(/^\.+|\.+$/g, '')).filter(Boolean);

export function haystack(t: { name: string; summary: string; keywords?: string[]; formats?: string[] }): string {
  return fold([t.name, t.summary, ...(t.keywords || []), ...(t.formats || [])].join(' '));
}

export function matches(hay: string, query: string): boolean {
  return words(query).every((w) => hay.includes(w));
}

export function initCatSearch(): void {
  const box = document.querySelector<HTMLElement>('[data-cat-search]');
  const input = box?.querySelector<HTMLInputElement>('input');
  if (!box || !input) return;
  const status = box.querySelector<HTMLElement>('[data-cat-status]')!;
  const empty = document.querySelector<HTMLElement>('[data-cat-empty]');
  const emptyQ = empty?.querySelector<HTMLElement>('[data-cat-q]');
  const clear = box.querySelector<HTMLButtonElement>('[data-cat-clear]');
  const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-cat-sec]'));
  const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-find]'));
  const total = cards.length;
  const label = box.dataset.catSearch || 'tools';

  const run = (push = true) => {
    const q = input.value;
    const on = q.trim().length > 0;
    let shown = 0;
    cards.forEach((c) => { const ok = matches(c.dataset.find || '', q); c.hidden = !ok; if (ok) shown++; });
    sections.forEach((s) => {
      const n = s.querySelectorAll('[data-find]:not([hidden])').length;
      s.hidden = n === 0;
      const count = s.querySelector<HTMLElement>('[data-cat-count]');
      if (count) count.textContent = String(n);
    });
    if (clear) clear.hidden = !on;
    status.textContent = on ? (shown ? `${shown} of ${total} ${label} match` : '') : '';
    if (empty) { empty.hidden = !on || shown > 0; if (emptyQ) emptyQ.textContent = q.trim(); }
    if (push) {
      const url = new URL(location.href);
      if (on) url.searchParams.set('q', q.trim()); else url.searchParams.delete('q');
      history.replaceState(history.state, '', url);
    }
  };

  input.addEventListener('input', () => run());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && input.value) { e.preventDefault(); e.stopPropagation(); input.value = ''; run(); }
  });
  clear?.addEventListener('click', () => { input.value = ''; run(); input.focus(); });
  document.querySelector<HTMLButtonElement>('[data-cat-everywhere]')?.addEventListener('click', () => { void import('./palette').then((m) => m.openPalette(input.value.trim())); });

  const initial = new URLSearchParams(location.search).get('q');
  if (initial) { input.value = initial.slice(0, 80); run(false); }
}
