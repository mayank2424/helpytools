import type { ToolContext } from '../../kit/types';
import { h, field, input, button, copyButton, announce } from '../../kit/dom';
import { makeFile } from '../../kit/files';
import { toCsv } from '../csv-editor/logic';
import { toRecords } from '../csv-studio/logic';
import { FIELDS, generate, type FieldKind } from './logic';

const css = `
.dv-sd { display: grid; gap: 14px; }
.dv-sd__fields { display: flex; flex-wrap: wrap; gap: 6px; }
.dv-sd__f { height: 32px; padding: 0 12px; border: 1px solid var(--line-strong); border-radius: 999px; background: transparent; color: var(--ink-2); font: 600 13px/1 var(--sans); cursor: pointer; }
.dv-sd__f[aria-pressed='true'] { background: var(--accent-soft); color: var(--accent-ink); border-color: var(--accent); }
.dv-sd__opts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 160px), 1fr)); gap: 12px; align-items: end; }
.dv-sd__wrap { overflow: auto; max-height: 420px; border: 1px solid var(--line); border-radius: 16px; background: var(--surface); }
.dv-sd table { border-collapse: collapse; width: max-content; min-width: 100%; font-size: 13.5px; }
.dv-sd th, .dv-sd td { padding: 8px 12px; border-bottom: 1px solid var(--line); text-align: left; white-space: nowrap; }
.dv-sd th { position: sticky; top: 0; background: var(--surface-2); font-weight: 700; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let picked: FieldKind[] = ['id', 'name', 'email', 'city', 'date', 'amount'];
  let rows: string[][] = [];
  const count = input({ type: 'number', min: '1', max: '10000', value: '50', inputmode: 'numeric', 'data-sd-count': '' });
  const seed = input({ type: 'number', min: '1', value: '2026', inputmode: 'numeric', 'data-sd-seed': '' });
  const chips = h('div', { class: 'dv-sd__fields', role: 'group', 'aria-label': 'Columns' });
  const wrap = h('div', { class: 'dv-sd__wrap', tabindex: '0', role: 'region', 'aria-label': 'Preview' });
  const info = h('p', { class: 'muted', 'aria-live': 'polite', 'data-sd-info': '' });

  function render() {
    const n = Number(count.value);
    if (!picked.length) { ctx.error('Tick at least one column.'); wrap.replaceChildren(); rows = []; return; }
    if (!(n >= 1 && n <= 10000)) { ctx.error('Rows can be from 1 to 10,000.'); return; }
    ctx.error(null);
    rows = generate(picked, n, Number(seed.value) || 1);
    wrap.replaceChildren(h('table', null, h('thead', null, h('tr', null, ...rows[0].map((c) => h('th', { scope: 'col' }, c)))), h('tbody', null, ...rows.slice(1, 31).map((r) => h('tr', null, ...r.map((c) => h('td', null, c)))))));
    info.textContent = `${(rows.length - 1).toLocaleString('en-US')} rows, ${rows[0].length} columns. Showing the first ${Math.min(30, rows.length - 1)}.`;
  }
  function paintChips() {
    chips.replaceChildren(...FIELDS.map((f) => { const b = h('button', { type: 'button', class: 'dv-sd__f', 'aria-pressed': String(picked.includes(f.kind)) }, f.label); b.addEventListener('click', () => { picked = picked.includes(f.kind) ? picked.filter((k) => k !== f.kind) : [...picked, f.kind]; paintChips(); render(); }); return b; }));
  }
  count.addEventListener('input', render); seed.addEventListener('input', render);
  const save = (label: string, make: () => File, variant: '' | 'ghost' = '') => button(label, () => { if (rows.length) ctx.emitResult({ files: [make()], summary: `${(rows.length - 1).toLocaleString('en-US')} rows of sample data.` }); }, variant, { class: 'btn--sm' });

  root.append(h('style', null, css), h('div', { class: 'dv-sd' },
    h('div', { class: 'panel stack' }, h('p', { class: 'muted', style: 'font-size:13px' }, 'Columns (click to add or remove; they appear in the order you add them):'), chips,
      h('div', { class: 'dv-sd__opts' }, field('Rows', count), field('Seed', seed, 'Same seed, same table.'), button('New data', () => { seed.value = String(Math.floor(Math.random() * 900000) + 1); render(); announce('New data'); }, 'ghost'))),
    h('div', { class: 'row', style: 'justify-content:space-between' }, info, h('div', { class: 'row' },
      save('Download CSV', () => makeFile(toCsv(rows), 'sample-data.csv', 'text/csv')),
      save('Download JSON', () => makeFile(JSON.stringify(toRecords(rows), null, 2), 'sample-data.json', 'application/json'), 'ghost'),
      copyButton(() => toCsv(rows, ',', '\n'), 'Copy CSV'))),
    wrap));
  paintChips(); render();
}
