import type { ToolContext } from '../../kit/types';
import { h, button, input, field, announce } from '../../kit/dom';
import { css, valueRow } from '../json-formatter/devkit';
import { CLASSES, PERMS, bit, SETUID, SETGID, STICKY, parseOctal, parseSymbolic, toOctal, toSymbolic, toChmodSymbolic, describe } from './logic';

const CSS = `
.cm-grid { width: 100%; border-collapse: collapse; }
.cm-grid th, .cm-grid td { padding: 6px 8px; text-align: center; border-bottom: 1px solid var(--rule); }
.cm-grid th:first-child, .cm-grid td:first-child { text-align: left; }
.cm-grid th { font: 500 12px/1.3 var(--mono); color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; }
.cm-grid input { width: 22px; height: 22px; accent-color: var(--ink); margin: 11px; }
.cm-sym { font-family: var(--mono); font-size: 18px; letter-spacing: 0.04em; }
.cm-explain { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 4px; }
`;

const PRESETS: [string, string][] = [['644', 'Files'], ['755', 'Scripts, folders'], ['600', 'Private file'], ['700', 'Private folder'], ['775', 'Shared folder'], ['777', 'Everyone']];

export function mount(root: HTMLElement, ctx: ToolContext) {
  let mode = 0o644;
  const boxes: HTMLInputElement[][] = CLASSES.map((c, ci) => PERMS.map((p, pi) => {
    const b = h('input', { type: 'checkbox', 'aria-label': `${c} ${p}` }) as HTMLInputElement;
    b.addEventListener('change', () => { mode = b.checked ? mode | bit(ci, pi) : mode & ~bit(ci, pi); paint('box'); });
    return b;
  }));
  const special = ([[SETUID, 'Setuid'], [SETGID, 'Setgid'], [STICKY, 'Sticky']] as const).map(([v, label]) => {
    const b = h('input', { type: 'checkbox', 'aria-label': label }) as HTMLInputElement;
    b.addEventListener('change', () => { mode = b.checked ? mode | v : mode & ~v; paint('box'); });
    return { b, label };
  });
  const octal = input({ inputmode: 'numeric', autocomplete: 'off', spellcheck: 'false', class: 'input cm-sym' });
  const sym = input({ autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', class: 'input cm-sym' });
  const fname = input({ value: 'file', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off' });
  octal.addEventListener('input', () => { const r = parseOctal(octal.value); if (typeof r === 'number') { mode = r; ctx.error(null); paint('octal'); } else ctx.error(r.error); });
  sym.addEventListener('input', () => { const r = parseSymbolic(sym.value); if (typeof r === 'number') { mode = r; ctx.error(null); paint('sym'); } else ctx.error(r.error); });
  fname.addEventListener('input', () => paint('name'));

  const cmdOct = valueRow('chmod with octal');
  const cmdSym = valueRow('chmod with symbols');
  const lsRow = valueRow('ls -l shows');
  const explain = h('ul', { class: 'cm-explain', 'aria-live': 'polite' });

  const grid = h('table', { class: 'cm-grid' },
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Who'), ...PERMS.map((p) => h('th', { scope: 'col' }, p)))),
    h('tbody', null, CLASSES.map((c, ci) => h('tr', null, h('th', { scope: 'row', style: 'text-transform:capitalize' }, c), ...boxes[ci].map((b) => h('td', null, b))))));
  const specialRow = h('div', { class: 'row', style: 'gap:0 18px' }, special.map(({ b, label }) => h('label', { class: 'check' }, b, h('span', null, label))));

  root.append(css('chmod-calculator', CSS),
    h('div', { class: 'row', role: 'group', 'aria-label': 'Common modes' }, PRESETS.map(([m, l]) => button(`${m} ${l}`, () => { mode = parseInt(m, 8); ctx.error(null); paint('preset'); }, 'ghost', { class: 'btn--sm' }))),
    h('div', { class: 'split' },
      h('div', { class: 'panel stack' }, h('div', { class: 'table-wrap' }, grid), h('span', { class: 'label' }, 'Special bits'), specialRow),
      h('div', { class: 'stack' }, field('Octal', octal), field('Symbolic', sym, 'Also accepts ls -l output such as -rwxr-xr-x.'), field('File name for the command', fname))),
    h('div', { class: 'panel stack' }, cmdOct.el, cmdSym.el, lsRow.el, h('span', { class: 'label' }, 'What it means'), explain));

  function paint(from: string) {
    boxes.forEach((row, ci) => row.forEach((b, pi) => { b.checked = !!(mode & bit(ci, pi)); }));
    special.forEach(({ b }, i) => { b.checked = !!(mode & [SETUID, SETGID, STICKY][i]); });
    if (from !== 'octal') octal.value = toOctal(mode);
    if (from !== 'sym') sym.value = toSymbolic(mode);
    const name = fname.value.trim() || 'file';
    const q = /[^\w./-]/.test(name) ? `'${name.replace(/'/g, `'\\''`)}'` : name;
    cmdOct.set(`chmod ${toOctal(mode)} ${q}`);
    cmdSym.set(`chmod ${toChmodSymbolic(mode)} ${q}`);
    lsRow.set(`-${toSymbolic(mode)}`);
    explain.replaceChildren(...describe(mode).map((l) => h('li', null, l)));
    if (from !== 'name') announce(`${toOctal(mode)}, ${toSymbolic(mode)}`);
  }
  paint('init');
}
