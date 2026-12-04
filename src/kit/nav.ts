/**
 * Navigation behaviour: the desktop sidebar's collapse (remembered in this browser), the phone sheets
 * (Browse, Kit, More) and the "Recently used" lists. Storage problems never break the page.
 */
const SIDE_KEY = 'helpytools:sidebar';
const RECENT_KEY = 'helpytools:recent';

export type SideState = 'open' | 'rail';

export function readSide(): SideState {
  try { return localStorage.getItem(SIDE_KEY) === 'rail' ? 'rail' : 'open'; } catch { return 'open'; }
}

export function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string' && /^[a-z0-9-]{2,64}$/.test(s)) : [];
  } catch { return []; }
}

function applySide(state: SideState) {
  const root = document.documentElement;
  if (state === 'rail') root.dataset.side = 'rail'; else delete root.dataset.side;
  document.querySelectorAll<HTMLButtonElement>('[data-side-toggle]').forEach((b) => {
    const open = state === 'open';
    b.setAttribute('aria-expanded', String(open));
    const label = open ? 'Collapse the sidebar' : 'Expand the sidebar';
    b.setAttribute('aria-label', label); b.title = label;
  });
}

function setupSidebar() {
  applySide(readSide());
  document.querySelectorAll<HTMLButtonElement>('[data-side-toggle]').forEach((b) => b.addEventListener('click', () => {
    const next: SideState = document.documentElement.dataset.side === 'rail' ? 'open' : 'rail';
    applySide(next);
    try { localStorage.setItem(SIDE_KEY, next); } catch { /* storage blocked: the choice lasts for this page */ }
  }));
}

function setupSheets() {
  document.querySelectorAll<HTMLButtonElement>('[data-sheet]').forEach((btn) => {
    const dlg = document.getElementById(`sheet-${btn.dataset.sheet}`) as HTMLDialogElement | null;
    if (!dlg) return;
    btn.addEventListener('click', () => {
      document.querySelectorAll<HTMLDialogElement>('dialog.msheet[open]').forEach((d) => d.close());
      dlg.showModal();
      btn.setAttribute('aria-expanded', 'true');
    });
    dlg.addEventListener('close', () => { btn.setAttribute('aria-expanded', 'false'); });
    // A tap on the dimmed backdrop (outside the box) closes the sheet.
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  });
  // Anything inside a sheet that opens something else (search, tray) closes the sheet first.
  document.querySelectorAll('dialog.msheet [data-tray-open], dialog.msheet [data-open-palette]').forEach((el) =>
    el.addEventListener('click', () => (el.closest('dialog') as HTMLDialogElement | null)?.close()));
}

async function renderRecent() {
  const here = document.body.dataset.tool;
  const recent = readRecent().filter((s) => s !== here).slice(0, 5);
  const groups = Array.from(document.querySelectorAll<HTMLElement>('[data-side-recent]'));
  if (!groups.length) return;
  if (!recent.length) { groups.forEach((g) => { g.hidden = true; }); return; }
  let index: Record<string, { n: string; c: string }> = {};
  try {
    const { loadIndex } = await import('./index-client');
    index = Object.fromEntries((await loadIndex()).map((t: { s: string; n: string; c: string }) => [t.s, t]));
  } catch { /* offline: fall back to slugs */ }
  const known = recent.filter((s) => !Object.keys(index).length || index[s]);
  groups.forEach((g) => {
    const list = g.querySelector('[data-recent-list]');
    if (!list) return;
    list.replaceChildren(...known.map((s) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.className = 'side__item'; a.href = `/${s}`;
      const dot = document.createElement('span'); dot.className = 'side__dot'; dot.setAttribute('aria-hidden', 'true');
      if (index[s]?.c) dot.style.setProperty('--c', `var(--cat-${index[s].c})`);
      const t = document.createElement('span'); t.className = 'side__label'; t.textContent = index[s]?.n || s;
      a.append(dot, t);
      li.append(a);
      return li;
    }));
    g.hidden = known.length === 0;
  });
}

function clearRecent() {
  try { localStorage.removeItem(RECENT_KEY); } catch { /* storage blocked */ }
  document.querySelectorAll<HTMLElement>('[data-side-recent]').forEach((g) => { g.hidden = true; });
}

/** Foldable sidebar groups (Recently used, Your kit) remember being folded in this browser. */
const FOLD_KEY = 'helpytools:side-folds';
function setupFolds() {
  let folded: string[] = [];
  try { const v = JSON.parse(localStorage.getItem(FOLD_KEY) || '[]'); if (Array.isArray(v)) folded = v.filter((x) => typeof x === 'string'); } catch { /* corrupt: all open */ }
  document.querySelectorAll<HTMLDetailsElement>('details[data-fold]').forEach((d) => {
    const id = d.dataset.fold!;
    d.open = !folded.includes(id);
    d.addEventListener('toggle', () => {
      folded = d.open ? folded.filter((x) => x !== id) : [...new Set([...folded, id])];
      try { localStorage.setItem(FOLD_KEY, JSON.stringify(folded)); } catch { /* storage blocked */ }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-recent-clear]').forEach((b) => b.addEventListener('click', clearRecent));
}

export function initNav(): void {
  setupSidebar();
  setupSheets();
  setupFolds();
  void renderRecent();
}
