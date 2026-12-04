import type { ToolContext } from '../../kit/types';
import { h, field, input, select, segmented, button, announce, debounce, copyButton } from '../../kit/dom';
import { CATEGORIES, categoryById, convert, formatNumber, parseNumber, belowAbsoluteZero } from './logic';

const KEY = 'helpytools:everyday:unit-converter';

const css = `
.ev-uc__form { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr) auto minmax(0, 1.3fr); gap: 12px; align-items: end; }
.ev-uc__form .input { font-family: var(--mono); font-size: 18px; }
@media (max-width: 720px) { .ev-uc__form { grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); } .ev-uc__val { grid-column: 1 / -1; } }
@media (max-width: 560px) { .ev-uc__form { grid-template-columns: minmax(0, 1fr); } .ev-uc__form .btn { width: 100%; } }
.ev-uc__out { display: flex; flex-direction: column; gap: 10px; }
.ev-uc__res { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 14px; }
.ev-uc__res .big-num { overflow-wrap: anywhere; font-variant-numeric: tabular-nums; font-size: clamp(34px, 7vw, 64px); }
.ev-uc__unit { font: 600 18px/1.2 var(--mono); }
.ev-uc__from { font: 500 16px/1.2 var(--mono); color: var(--muted); overflow-wrap: anywhere; }
.ev-uc__rate { font: 400 14px/1.6 var(--mono); color: var(--ink-2); }
.ev-uc__table td:last-child, .ev-uc__table th:last-child { text-align: right; font-family: var(--mono); font-variant-numeric: tabular-nums; }
.ev-uc__table tr.is-on td { background: var(--amber-soft); }
.ev-uc__seg .seg { width: 100%; }
`;

/** PRESET keys: `cat` (a CATEGORIES id), optional `from` and `to` (unit ids in that category). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  let state = { cat: 'length', from: 'km', to: 'mi', value: '10' };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    const c = s && categoryById(s.cat);
    if (c && c.units.some((u) => u.id === s.from) && c.units.some((u) => u.id === s.to)) state = { cat: s.cat, from: s.from, to: s.to, value: String(s.value ?? c.example) };
  } catch { /* ignore */ }
  // A preset page opens on its quantity (and optional units), ignoring what was saved last time.
  const pc = typeof ctx.preset.cat === 'string' ? categoryById(ctx.preset.cat) : undefined;
  if (pc) {
    const has = (u: unknown) => typeof u === 'string' && pc.units.some((x) => x.id === u);
    state = { cat: pc.id, from: has(ctx.preset.from) ? String(ctx.preset.from) : pc.defaults[0], to: has(ctx.preset.to) ? String(ctx.preset.to) : pc.defaults[1], value: String(pc.example) };
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ } };

  const valueIn = input({ type: 'text', inputmode: 'decimal', value: state.value, autocomplete: 'off', 'data-uc-value': '' });
  const fromSel = select([], undefined, (v) => { state.from = v; render(); });
  const toSel = select([], undefined, (v) => { state.to = v; render(); });
  fromSel.setAttribute('data-uc-from', ''); toSel.setAttribute('data-uc-to', '');
  const swap = button('Swap', () => { [state.from, state.to] = [state.to, state.from]; fill(); render(); announce('Units swapped.'); }, 'ghost', { 'aria-label': 'Swap units' });
  const catSeg = segmented('What to convert', CATEGORIES.map((c) => ({ value: c.id, label: c.label })), state.cat, (v) => {
    const c = categoryById(v)!;
    state = { cat: v, from: c.defaults[0], to: c.defaults[1], value: String(c.example) };
    valueIn.value = state.value;
    fill(); render();
    announce(`${c.label} units.`);
  });

  const fromLine = h('p', { class: 'ev-uc__from' });
  const bigNum = h('span', { class: 'big-num', 'data-uc-result': '' });
  const unitEl = h('span', { class: 'ev-uc__unit' });
  const rate = h('p', { class: 'ev-uc__rate' });
  let text = '';
  const copy = copyButton(() => text, 'Copy result');
  const out = h('div', { class: 'panel ev-uc__out', 'aria-live': 'polite' }, fromLine, h('div', { class: 'ev-uc__res' }, bigNum, unitEl), rate, h('div', { class: 'row' }, copy));
  const tbody = h('tbody');
  const tableTitle = h('h2', { class: 'label' });
  const table = h('div', { class: 'panel stack' }, tableTitle, h('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': 'Value in every unit' }, h('table', { class: 'table ev-uc__table' },
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Unit'), h('th', { scope: 'col' }, 'Value'))), tbody)));

  function fill() {
    const c = categoryById(state.cat)!;
    const opts = c.units.map((u) => h('option', { value: u.id }, u.label));
    fromSel.replaceChildren(...opts.map((o) => o.cloneNode(true)));
    toSel.replaceChildren(...opts);
    fromSel.value = state.from; toSel.value = state.to;
  }
  const short = (label: string) => (/\(([^)]+)\)$/.exec(label)?.[1] || label).replace(/^.*, /, '');

  function render() {
    const c = categoryById(state.cat)!;
    state.value = valueIn.value;
    save();
    const v = parseNumber(valueIn.value);
    if (v === null) {
      ctx.error(valueIn.value.trim() ? 'Type a number, for example 12.5 or 1,500.' : 'Type a value to convert.');
      valueIn.setAttribute('aria-invalid', 'true'); out.hidden = true; table.hidden = true; return;
    }
    if (c.id === 'temperature' && belowAbsoluteZero(v, state.from)) {
      ctx.error('That is below absolute zero (0 K, -273.15 °C, -459.67 °F), which is not a possible temperature.');
      valueIn.setAttribute('aria-invalid', 'true'); out.hidden = true; table.hidden = true; return;
    }
    ctx.error(null); valueIn.removeAttribute('aria-invalid'); out.hidden = false; table.hidden = false;
    const f = c.units.find((u) => u.id === state.from)!, t = c.units.find((u) => u.id === state.to)!;
    const r = convert(v, c.id, f.id, t.id)!;
    fromLine.textContent = `${formatNumber(v)} ${f.label} =`;
    bigNum.textContent = formatNumber(r);
    unitEl.textContent = t.label;
    text = `${formatNumber(v)} ${short(f.label)} = ${formatNumber(r)} ${short(t.label)}`;
    rate.textContent = c.id === 'temperature'
      ? formulaFor(f.id, t.id)
      : `1 ${short(f.label)} = ${formatNumber(convert(1, c.id, f.id, t.id)!)} ${short(t.label)}`;
    tableTitle.textContent = `${formatNumber(v)} ${short(f.label)} in every ${c.label.toLowerCase()} unit`;
    tbody.replaceChildren(...c.units.map((u) => h('tr', { class: u.id === t.id ? 'is-on' : '' }, h('td', null, u.label), h('td', null, formatNumber(convert(v, c.id, f.id, u.id)!)))));
    say();
  }
  const say = debounce(() => { if (!out.hidden) announce(text); }, 900);
  valueIn.addEventListener('input', debounce(render, 80));

  root.append(h('style', null, css),
    h('div', { class: 'ev-uc__seg' }, catSeg),
    h('div', { class: 'panel stack' },
      h('div', { class: 'ev-uc__form' }, h('div', { class: 'ev-uc__val' }, field('Value', valueIn)), field('From', fromSel), h('div', { class: 'field' }, swap), field('To', toSel)),
      h('p', { class: 'muted', style: 'font-size:13px' }, 'Factors are exact SI and NIST definitions, for example 1 inch = 2.54 cm and 1 pound = 0.45359237 kg. Data sizes show both decimal units (kB, MB, GB: powers of 1000) and binary units (KiB, MiB, GiB: powers of 1024).')),
    out, table);
  fill(); render();
}

function formulaFor(from: string, to: string): string {
  const k: Record<string, string> = {
    'C>F': '°F = °C × 9/5 + 32', 'F>C': '°C = (°F - 32) × 5/9', 'C>K': 'K = °C + 273.15', 'K>C': '°C = K - 273.15',
    'F>K': 'K = (°F - 32) × 5/9 + 273.15', 'K>F': '°F = (K - 273.15) × 9/5 + 32', 'K>R': '°R = K × 9/5', 'R>K': 'K = °R × 5/9',
    'C>R': '°R = (°C + 273.15) × 9/5', 'R>C': '°C = °R × 5/9 - 273.15', 'F>R': '°R = °F + 459.67', 'R>F': '°F = °R - 459.67',
  };
  return k[`${from}>${to}`] || 'Same unit.';
}
