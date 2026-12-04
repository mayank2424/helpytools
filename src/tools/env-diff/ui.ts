import type { ToolContext } from '../../kit/types';
import { h, button, checkbox, debounce, announce } from '../../kit/dom';
import { plural } from '../../kit/format';
import { css, textInput, textOutput, fileButton, loadTextFile } from '../json-formatter/devkit';
import { parseEnv, diffEnv, mask, counts, report, type DiffRow } from './logic';

const LEFT = `# .env.example
APP_NAME=HelpyTools
APP_URL=http://localhost:3000
DEBUG=true
DATABASE_URL="postgres://app:secret@localhost:5432/app"
STRIPE_KEY=sk_test_123
MAIL_FROM="hello@example.com"`;
const RIGHT = `# .env
APP_NAME=HelpyTools
APP_URL=https://helpytools.example
DEBUG=false
DATABASE_URL="postgres://app:s3cret@db.internal:5432/app"
MAIL_FROM="hello@example.com"
SENTRY_DSN=https://abc@o1.ingest.example/2
export FEATURE_FLAGS="search,tray"`;

const CSS = `
.ed-table td { font-family: var(--mono); font-size: 13px; word-break: break-all; }
.ed-st { font: 600 12px/1 var(--mono); text-transform: uppercase; letter-spacing: 0.05em; white-space: nowrap; }
.ed-added { color: var(--ok); } .ed-removed { color: var(--err); } .ed-changed { color: var(--amber-text); } .ed-same { color: var(--muted); }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let show = false;
  let includeSame = false;
  const onError = (m: string) => ctx.error(m);
  const mk = (label: string, side: string) => {
    const t = textInput(label, { rows: 10, placeholder: 'KEY=value, one per line. Paste, or open a .env file.', onInput: () => schedule() });
    t.actions.prepend(fileButton(`Open ${side} file`, undefined, (f) => loadTextFile(f, (v) => { t.area.value = v; run(); }, onError)));
    return t;
  };
  const left = mk('Left file (for example .env.example)', 'left');
  const right = mk('Right file (for example .env)', 'right');
  const exBtn = button('Try an example', () => { left.area.value = LEFT; right.area.value = RIGHT; run(); }, 'ghost', { class: 'btn--sm' });
  const showBox = checkbox('Show values', false, (v) => { show = v; paint(); });
  const sameBox = checkbox('Include unchanged keys', false, (v) => { includeSame = v; paint(); });
  const stats = h('div', { class: 'stat-row' });
  const notes = h('div', { class: 'stack', style: 'gap:6px' });
  const tbody = h('tbody');
  const table = h('div', { class: 'table-wrap' }, h('table', { class: 'table ed-table' },
    h('caption', { class: 'sr-only' }, 'Differences between the two files'),
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Key'), h('th', { scope: 'col' }, 'Change'), h('th', { scope: 'col' }, 'Left'), h('th', { scope: 'col' }, 'Right'))),
    tbody));
  const out = textOutput('Differences as text', { rows: 6, filename: () => 'env-diff.txt', placeholder: 'A plain list of the differences appears here.' });

  root.append(css('env-diff', CSS),
    h('div', { class: 'toolbar' }, exBtn, showBox, sameBox),
    h('div', { class: 'split' }, left.el, right.el),
    stats, notes, table, out.el);

  let rows: DiffRow[] = [];
  const schedule = debounce(() => run(), 150);
  function run() {
    const a = parseEnv(left.area.value), b = parseEnv(right.area.value);
    rows = diffEnv(a.entries, b.entries);
    const errs = [...a.errors.map((e) => `Left file, ${e.message.charAt(0).toLowerCase()}${e.message.slice(1)}`), ...b.errors.map((e) => `Right file, ${e.message.charAt(0).toLowerCase()}${e.message.slice(1)}`)];
    ctx.error(errs.length ? `${errs[0]}${errs.length > 1 ? ` (and ${plural(errs.length - 1, 'more problem')})` : ''}` : null);
    notes.replaceChildren(...[...a.duplicates.map((k) => `Left file sets ${k} more than once; the last value is used.`), ...b.duplicates.map((k) => `Right file sets ${k} more than once; the last value is used.`)]
      .map((t) => h('p', { class: 'notice' }, t)));
    paint();
    const c = counts(rows);
    if (left.area.value.trim() || right.area.value.trim()) announce(`${c.added} added, ${c.removed} removed, ${c.changed} changed`);
  }
  function paint() {
    const c = counts(rows);
    const empty = !left.area.value.trim() && !right.area.value.trim();
    stats.replaceChildren(...([['Added', c.added], ['Removed', c.removed], ['Changed', c.changed], ['Same', c.same]] as const)
      .map(([l, n]) => h('div', { class: 'stat' }, h('b', null, String(n)), h('span', null, l))));
    const shown = rows.filter((r) => includeSame || r.status !== 'same');
    const val = (v: string | undefined) => (v === undefined ? '' : show ? (v === '' ? '(empty)' : v) : mask(v));
    tbody.replaceChildren(...(shown.length ? shown.map((r) => h('tr', null,
      h('td', null, r.key), h('td', null, h('span', { class: `ed-st ed-${r.status}` }, r.status)), h('td', null, val(r.left)), h('td', null, val(r.right))))
      : [h('tr', null, h('td', { colspan: '4', class: 'muted', style: 'font-family:var(--sans)' }, empty ? 'Paste two files, or press Try an example.' : 'No differences. Both files set the same keys to the same values.'))]));
    out.set(empty ? '' : report(rows, show, includeSame) || 'No differences.');
  }
  const [f1, f2] = ctx.initialFiles;
  if (f1) loadTextFile(f1, (v) => { left.area.value = v; run(); }, onError);
  if (f2) loadTextFile(f2, (v) => { right.area.value = v; run(); }, onError);
  paint();
}
