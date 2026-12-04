import type { ToolContext } from '../../kit/types';
import { h, input, field, button, checkbox, textarea, debounce, announce } from '../../kit/dom';
import { css } from '../json-formatter/devkit';
import { parseVersion, parseRange, check, rangeText, maxSatisfying, fmt, type SemVer } from './logic';

const CSS = `
.sv-range { font: 500 15px/1.5 var(--mono); word-break: break-word; }
.sv-ver { font-family: var(--mono); white-space: nowrap; }
.sv-verdict { font-family: var(--mono); font-weight: 600; white-space: nowrap; }
.sv-yes { color: var(--ok); }
.sv-no { color: var(--err); }
.sv-notes { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 4px; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let incPre = false;
  const range = input({ placeholder: '^1.2.3', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', class: 'input dv-mono' });
  const versions = textarea({ rows: 6, placeholder: 'One version per line, like 1.4.0' });
  const out = h('div', { class: 'stack', 'aria-live': 'polite' });
  const run = debounce(() => paint(), 150);
  range.addEventListener('input', run);
  versions.addEventListener('input', run);

  const example = () => { range.value = '^1.2.3 || >=2.5.0'; versions.value = '1.2.3\n1.9.0\n2.0.0\n2.5.1\n1.10.0-beta.1\n0.9.9'; paint(); };
  root.append(css('semver-checker', CSS),
    h('div', { class: 'row' }, button('Try an example', example, 'ghost', { class: 'btn--sm' }), checkbox('Include prereleases', false, (v) => { incPre = v; paint(); })),
    h('div', { class: 'split' }, field('Range', range, 'Examples: ^1.2.3, ~2.0, 1.x, >=1.4.0 <2, 1.2 - 1.8'), field('Versions to test', versions)),
    out);

  function paint() {
    const rs = range.value.trim();
    const lines = versions.value.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!rs && !lines.length) { ctx.error(null); out.replaceChildren(h('p', { class: 'dv-empty' }, 'Type a range and some versions, or press Try an example.')); return; }
    const r = parseRange(rs);
    if ('error' in r) { ctx.error(`The range is not valid: ${r.error}`); return; }
    const parsed = lines.map((l) => ({ l, v: parseVersion(l) }));
    const bad = parsed.find((p) => 'error' in p.v);
    if (bad) ctx.error((bad.v as { error: string }).error); else ctx.error(null);
    const good = parsed.filter((p): p is { l: string; v: SemVer } => !('error' in p.v));
    const notes = r.sets.flatMap((s) => s.notes);
    const results = good.map((p) => ({ ...p, c: check(p.v, r, incPre) }));
    const best = maxSatisfying(good.map((p) => p.v), r, incPre);
    const matchCount = results.filter((x) => x.c.ok).length;
    out.replaceChildren(
      h('div', { class: 'panel stack' },
        h('span', { class: 'label' }, 'The range means'),
        h('p', { class: 'sv-range' }, rangeText(r)),
        h('ul', { class: 'sv-notes' }, notes.map((n) => h('li', null, n)))),
      results.length ? h('div', { class: 'stat-row' },
        h('div', { class: 'stat' }, h('b', null, `${matchCount} of ${results.length}`), h('span', null, 'Versions match')),
        h('div', { class: 'stat' }, h('b', null, best ? fmt(best) : 'None'), h('span', null, 'Highest match'))) : null,
      results.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Version'), h('th', { scope: 'col' }, 'Result'), h('th', { scope: 'col' }, 'Why'))),
        h('tbody', null, results.map((x) => h('tr', null,
          h('td', { class: 'sv-ver' }, x.l),
          h('td', { class: `sv-verdict ${x.c.ok ? 'sv-yes' : 'sv-no'}` }, x.c.ok ? 'Satisfies' : 'Does not'),
          h('td', null, x.c.reason)))))) : h('p', { class: 'dv-empty' }, 'Add versions to test, one per line.'),
    );
    if (results.length) announce(`${matchCount} of ${results.length} versions match.`);
  }
  paint();
}
