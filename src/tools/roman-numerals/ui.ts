import type { ToolContext } from '../../kit/types';
import { h, field, input, button, announce, debounce, copyButton } from '../../kit/dom';
import { toRoman, fromRoman, breakdown } from './logic';

const css = `
.ev-rn__in { font: 500 24px/1.3 var(--mono) !important; letter-spacing: 0.04em; }
.ev-rn__out { display: flex; flex-direction: column; gap: 14px; }
.ev-rn__res { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 16px; }
.ev-rn__res .big-num { overflow-wrap: anywhere; letter-spacing: 0.02em; }
.ev-rn__dir { font: 500 14px/1.3 var(--mono); color: var(--muted); }
.ev-rn__parts { display: flex; flex-wrap: wrap; gap: 8px; list-style: none; margin: 0; padding: 0; }
.ev-rn__parts li { display: flex; flex-direction: column; align-items: center; gap: 2px; min-width: 56px; padding: 8px 10px; border: 1px solid var(--rule); border-radius: 8px; background: var(--paper-2); }
.ev-rn__parts b { font: 700 18px/1 var(--mono); }
.ev-rn__parts span { font: 400 12px/1 var(--mono); color: var(--muted); }
.ev-rn__ref { display: grid; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 6px; font: 400 14px/1.5 var(--mono); }
.ev-rn__ref span { padding: 6px 10px; border: 1px solid var(--rule); border-radius: 6px; background: var(--card); }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const year = new Date().getFullYear();
  const inp = input({ type: 'text', value: String(year), autocomplete: 'off', spellcheck: 'false', autocapitalize: 'characters', class: 'input ev-rn__in', 'data-rn-input': '' });
  const dir = h('p', { class: 'ev-rn__dir' });
  const bigNum = h('span', { class: 'big-num', 'data-rn-result': '' });
  const parts = h('ul', { class: 'ev-rn__parts', 'aria-label': 'How it adds up' });
  const sugg = h('p', { class: 'notice', hidden: true, 'data-rn-suggest': '' });
  let text = '';
  const copy = copyButton(() => text, 'Copy');
  const out = h('div', { class: 'panel ev-rn__out', 'aria-live': 'polite' }, dir, h('div', { class: 'ev-rn__res' }, bigNum), parts, h('div', { class: 'row' }, copy));

  function show(roman: string, value: number, toRomanDir: boolean) {
    out.hidden = false; sugg.hidden = true; ctx.error(null);
    dir.textContent = toRomanDir ? `${value.toLocaleString('en-US')} in Roman numerals` : `${roman} as a number`;
    text = toRomanDir ? roman : String(value);
    bigNum.textContent = text;
    parts.replaceChildren(...breakdown(value).map((b) => h('li', null, h('b', null, b.symbol), h('span', null, String(b.value)))));
  }
  function render() {
    const raw = inp.value.trim().replace(/[,\s_]/g, '');
    inp.removeAttribute('aria-invalid');
    if (!raw) { out.hidden = true; sugg.hidden = true; ctx.error('Type a number such as 2026, or a numeral such as MMXXVI.'); return; }
    if (/^\d+$/.test(raw)) {
      const n = Number(raw);
      const r = toRoman(n);
      if (!r) { out.hidden = true; inp.setAttribute('aria-invalid', 'true'); ctx.error('Standard Roman numerals go from 1 to 3999. Type a whole number in that range.'); return; }
      show(r, n, true);
    } else {
      const r = fromRoman(raw);
      if (!r.ok) {
        out.hidden = true; inp.setAttribute('aria-invalid', 'true'); ctx.error(r.error);
        sugg.hidden = !r.suggestion; sugg.textContent = r.suggestion || '';
        return;
      }
      show(raw.toUpperCase(), r.value, false);
    }
    say();
  }
  const say = debounce(() => { if (!out.hidden) announce(`${dir.textContent}: ${text}`); }, 900);
  inp.addEventListener('input', debounce(render, 80));

  const ex = (v: string) => button(v, () => { inp.value = v; render(); }, 'ghost', { class: 'btn--sm' });
  root.append(h('style', null, css),
    h('div', { class: 'panel stack' }, field('Number or Roman numeral', inp, 'Type digits to get a numeral, or letters to get the number. Works both ways from 1 to 3999.'),
      h('div', { class: 'row' }, h('span', { class: 'label' }, 'Try'), ex('1994'), ex('MCMLXXXIV'), ex('XLII'), ex('3999'))),
    sugg, out,
    h('section', { class: 'panel stack', 'aria-labelledby': 'ev-rn-ref' }, h('h2', { id: 'ev-rn-ref', class: 'label' }, 'The seven letters and the six subtractive pairs'),
      h('div', { class: 'ev-rn__ref' }, ...[['I', 1], ['V', 5], ['X', 10], ['L', 50], ['C', 100], ['D', 500], ['M', 1000], ['IV', 4], ['IX', 9], ['XL', 40], ['XC', 90], ['CD', 400], ['CM', 900]].map(([s, v]) => h('span', null, `${s} = ${v}`)))));
  render();
}
