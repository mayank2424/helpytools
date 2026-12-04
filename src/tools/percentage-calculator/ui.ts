import type { ToolContext } from '../../kit/types';
import { h, field, input, announce, debounce, copyButton } from '../../kit/dom';
import { percentOf, whatPercent, percentChange, wholeFromPart, beforeChange, parseNum, fmt } from './logic';

const css = `
.ev-pc { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 330px), 1fr)); gap: 16px; }
.ev-pc__card { display: flex; flex-direction: column; gap: 12px; }
.ev-pc__card h2 { font-size: 17px; letter-spacing: -0.01em; }
.ev-pc__inputs { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.ev-pc__inputs .input { font-family: var(--mono); }
.ev-pc__res { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; flex-wrap: wrap; border-top: 1px dashed var(--rule-strong); padding-top: 12px; }
.ev-pc__num { font: 700 clamp(28px, 4.5vw, 38px)/1.05 var(--mono); letter-spacing: -0.03em; color: var(--amber); overflow-wrap: anywhere; min-width: 0; }
.ev-pc__how { font: 400 13px/1.5 var(--mono); color: var(--muted); }
.ev-pc__num.is-bad { color: var(--muted); font-size: 16px; font-weight: 500; letter-spacing: 0; }
`;

interface Calc {
  key: string; title: string; a: [string, string]; b: [string, string];
  run(a: number, b: number): { value: number | null; text: string; how: string; bad?: string };
}

const CALCS: Calc[] = [
  { key: 'of', title: 'What is X% of Y?', a: ['Percent (X)', '15'], b: ['Of value (Y)', '80'], run: (a, b) => {
    const v = percentOf(a, b);
    return { value: v, text: v === null ? '' : fmt(v), how: `${fmt(a)}% of ${fmt(b)} = ${fmt(b)} × ${fmt(a)} / 100` };
  } },
  { key: 'what', title: 'X is what percent of Y?', a: ['Value (X)', '30'], b: ['Of value (Y)', '120'], run: (a, b) => {
    const v = whatPercent(a, b);
    return { value: v, text: v === null ? '' : `${fmt(v)}%`, how: `${fmt(a)} / ${fmt(b)} × 100`, bad: 'Y cannot be 0.' };
  } },
  { key: 'change', title: 'Percentage change from X to Y', a: ['From (X)', '80'], b: ['To (Y)', '100'], run: (a, b) => {
    const v = percentChange(a, b);
    return { value: v, text: v === null ? '' : `${v > 0 ? '+' : ''}${fmt(v)}%`, how: v === null ? '' : `${v >= 0 ? 'An increase' : 'A decrease'} of ${fmt(Math.abs(b - a))}: (${fmt(b)} - ${fmt(a)}) / ${fmt(Math.abs(a))} × 100`, bad: 'A change from 0 has no percentage.' };
  } },
  { key: 'whole', title: 'X is P% of what?', a: ['Value (X)', '12'], b: ['Percent (P)', '15'], run: (a, b) => {
    const v = wholeFromPart(a, b);
    return { value: v, text: v === null ? '' : fmt(v), how: `${fmt(a)} / ${fmt(b)} × 100`, bad: 'P cannot be 0.' };
  } },
  { key: 'before', title: 'Value before a P% change', a: ['Value after (X)', '118'], b: ['Change % (P, negative for a cut)', '18'], run: (a, b) => {
    const v = beforeChange(a, b);
    return { value: v, text: v === null ? '' : fmt(v), how: `${fmt(a)} / (1 ${b < 0 ? '-' : '+'} ${fmt(Math.abs(b))} / 100). Useful for removing tax or markup.`, bad: 'A 100% cut leaves nothing to work back from.' };
  } },
];

export function mount(root: HTMLElement, ctx: ToolContext) {
  const grid = h('div', { class: 'ev-pc' });
  const say = debounce((m: string) => announce(m), 900);
  const inv = (el: HTMLInputElement, bad: boolean) => { if (bad) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid'); };
  for (const c of CALCS) {
    const ia = input({ type: 'text', inputmode: 'decimal', value: c.a[1], autocomplete: 'off', 'data-pc-a': c.key });
    const ib = input({ type: 'text', inputmode: 'decimal', value: c.b[1], autocomplete: 'off', 'data-pc-b': c.key });
    const num = h('output', { class: 'ev-pc__num', 'data-pc-result': c.key, 'aria-live': 'polite' });
    const how = h('p', { class: 'ev-pc__how' });
    let text = '';
    const copy = copyButton(() => text);
    const titleId = `ev-pc-${c.key}`;
    const card = h('section', { class: 'panel ev-pc__card', 'aria-labelledby': titleId },
      h('h2', { id: titleId }, c.title), h('div', { class: 'ev-pc__inputs' }, field(c.a[0], ia), field(c.b[0], ib)),
      h('div', { class: 'ev-pc__res' }, num, copy), how);
    const render = (user = true) => {
      const a = parseNum(ia.value), b = parseNum(ib.value);
      inv(ia, a === null && ia.value.trim() !== '');
      inv(ib, b === null && ib.value.trim() !== '');
      if (a === null || b === null) {
        num.classList.add('is-bad'); num.textContent = (ia.value.trim() && ib.value.trim()) ? 'Type numbers, for example 12.5' : 'Fill in both boxes';
        how.textContent = ''; text = ''; copy.disabled = true; return;
      }
      const r = c.run(a, b);
      copy.disabled = r.value === null;
      num.classList.toggle('is-bad', r.value === null);
      num.textContent = r.value === null ? (r.bad || 'No answer') : r.text;
      how.textContent = r.value === null ? '' : r.how;
      text = r.text;
      if (user) say(`${c.title.replace(/\?$/, '')}: ${r.value === null ? r.bad : r.text}`);
    };
    const onInput = debounce(() => render(), 80);
    ia.addEventListener('input', onInput); ib.addEventListener('input', onInput);
    grid.append(card);
    render(false);
  }
  root.append(h('style', null, css), grid);
  void ctx;
}
