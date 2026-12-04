import type { ToolContext } from '../../kit/types';
import { h, button, select, input, checkbox, field, debounce } from '../../kit/dom';
import { css, valueRow } from '../json-formatter/devkit';
import { parseBig, toBase, group, bitLength } from './logic';

const CSS = `.nb-rows { display: grid; gap: 14px; } .nb-num { width: 90px; }`;

/** PRESET keys: `from` (2, 8, 10 or 16, the starting input base), `value` (a starting number, up to 64 characters). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  let base = [2, 8, 10, 16].includes(Number(ctx.preset.from)) ? Number(ctx.preset.from) : 10;
  let outBase = 36;
  let upper = true;
  let grouped = false;
  const num = input({ autocomplete: 'off', spellcheck: 'false', class: 'input dv-mono', placeholder: '255' });
  const baseSel = select([{ value: '2', label: 'Binary (2)' }, { value: '8', label: 'Octal (8)' }, { value: '10', label: 'Decimal (10)' }, { value: '16', label: 'Hex (16)' }, { value: 'custom', label: 'Other base' }], String(base), (v) => {
    if (v === 'custom') { customField.hidden = false; base = clampBase(custom.value); } else { customField.hidden = true; base = Number(v); }
    run();
  });
  const custom = input({ type: 'number', min: '2', max: '36', value: '36', class: 'input nb-num', inputmode: 'numeric' });
  const customField = field('Input base (2 to 36)', custom);
  customField.hidden = true;
  custom.addEventListener('input', () => { base = clampBase(custom.value); run(); });
  const outCustom = input({ type: 'number', min: '2', max: '36', value: '36', class: 'input nb-num', inputmode: 'numeric' });
  outCustom.addEventListener('input', () => { outBase = clampBase(outCustom.value); run(); });
  const upBox = checkbox('Uppercase hex', true, (v) => { upper = v; run(); });
  const grpBox = checkbox('Group digits', false, (v) => { grouped = v; run(); });

  const rows = { b2: valueRow('Binary (base 2)'), b8: valueRow('Octal (base 8)'), b10: valueRow('Decimal (base 10)'), b16: valueRow('Hexadecimal (base 16)'), bn: valueRow('Base 36') };
  const bits = h('p', { class: 'muted dv-small' });
  const outEl = h('div', { class: 'nb-rows', hidden: true }, ...Object.values(rows).map((r) => r.el), bits);
  const empty = h('p', { class: 'dv-empty' }, 'Type a number to convert it.');
  const ex = button('Try an example', () => { num.value = 'DEADBEEF'; baseSel.value = '16'; customField.hidden = true; base = 16; run(); }, 'ghost', { class: 'btn--sm' });

  root.append(
    css('number-base-converter', CSS),
    h('div', { class: 'panel stack' },
      h('div', { class: 'toolbar' }, h('div', { style: 'flex:1 1 240px;min-width:0' }, field('Number', num)), field('Written in', baseSel), customField, field('Also show base', outCustom)),
      h('div', { class: 'row' }, ex, upBox, grpBox)),
    h('div', { class: 'panel stack' }, empty, outEl),
  );

  function clampBase(v: string) { const n = Math.round(Number(v)); return Number.isFinite(n) ? n : 0; }
  const fmt = (n: bigint, b: number, size: number) => {
    const s = toBase(n, b, upper && b > 10);
    return grouped ? group(s, size) : s;
  };
  function run() {
    const t = num.value;
    if (!t.trim()) { outEl.hidden = true; empty.hidden = false; ctx.error(null); return; }
    try {
      if (outBase < 2 || outBase > 36) throw new Error('The extra output base must be a whole number from 2 to 36.');
      const n = parseBig(t, base);
      rows.b2.set(fmt(n, 2, 4));
      rows.b8.set(fmt(n, 8, 3));
      rows.b10.set(grouped ? group(n.toString(), 3, ',') : n.toString());
      rows.b16.set(fmt(n, 16, 4));
      rows.bn.set(fmt(n, outBase, 4));
      (rows.bn.el.querySelector('.label') as HTMLElement).textContent = `Base ${outBase}`;
      rows.bn.value.setAttribute('aria-label', `Base ${outBase}`);
      bits.textContent = `${bitLength(n)} bits`;
      outEl.hidden = false; empty.hidden = true;
      ctx.error(null);
    } catch (e) {
      outEl.hidden = true; empty.hidden = false;
      ctx.error(e instanceof Error ? e.message : String(e));
    }
  }
  num.addEventListener('input', debounce(run, 100));
  if (typeof ctx.preset.value === 'string' && ctx.preset.value.length <= 64) { num.value = ctx.preset.value; run(); }
}
