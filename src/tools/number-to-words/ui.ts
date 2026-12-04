import type { ToolContext } from '../../kit/types';
import { h, field, input, select, segmented, checkbox, announce, debounce, copyButton } from '../../kit/dom';
import { parseNumberText, numberToWords, toOrdinalWords, ordinalSuffix, chequeWords, groupDigits, sentenceCase, CURRENCIES, MAX_DIGITS } from './logic';

const KEY = 'helpytools:everyday:number-to-words';

const css = `
.ev-nw__in { font: 500 22px/1.3 var(--mono) !important; }
.ev-nw__list { display: grid; gap: 12px; }
.ev-nw__card { display: flex; flex-direction: column; gap: 8px; }
.ev-nw__head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
.ev-nw__head h2 { font: 500 12px/1.3 var(--mono); color: var(--muted); text-transform: uppercase; letter-spacing: 0.08em; }
.ev-nw__words { font: 500 clamp(18px, 2.6vw, 22px)/1.45 var(--sans); color: var(--ink); overflow-wrap: anywhere; }
.ev-nw__cheque { font: 500 18px/1.6 var(--mono); padding: 14px 16px; border: 1.5px dashed var(--rule-strong); border-radius: 8px; background: var(--paper-2); overflow-wrap: anywhere; }
.ev-nw__opts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr)); gap: 12px; align-items: end; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let s = { currency: 'INR', style: 'words', and: false };
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && typeof v === 'object') s = { ...s, ...v }; } catch { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } };

  const num = input({ type: 'text', inputmode: 'decimal', value: '123456.78', autocomplete: 'off', class: 'input ev-nw__in', 'data-nw-input': '' });
  const andBox = checkbox('Use "and" (British style: one hundred and five)', s.and, (v) => { s.and = v; save(); render(); });
  const curSel = select(CURRENCIES.map((c) => ({ value: c.code, label: `${c.code}: ${c.major[1]} and ${c.minor[1].toLowerCase()}` })), s.currency, (v) => { s.currency = v; save(); render(); });
  const styleSeg = segmented('Cheque style', [{ value: 'words', label: 'Words' }, { value: 'fraction', label: 'Fraction (56/100)' }], s.style, (v) => { s.style = v; save(); render(); });

  const card = (key: string, title: string, cls = 'ev-nw__words') => {
    const text = h('p', { class: cls, 'data-nw-out': key });
    const extra = h('p', { class: 'muted', style: 'font-size:13px' });
    const copy = copyButton(() => text.textContent || '');
    const id = `ev-nw-${key}`;
    const el = h('section', { class: 'panel ev-nw__card', 'aria-labelledby': id }, h('div', { class: 'ev-nw__head' }, h('h2', { id }, title), copy), text, extra);
    return { el, text, extra };
  };
  const cardinal = card('cardinal', 'In words');
  const ordinal = card('ordinal', 'Ordinal');
  const indian = card('indian', 'Indian numbering (lakh, crore)');
  const cheque = card('cheque', 'Cheque wording', 'ev-nw__cheque');
  cheque.el.insertBefore(h('div', { class: 'ev-nw__opts' }, field('Currency', curSel), h('div', { class: 'field' }, h('span', { class: 'label' }, 'Style'), styleSeg)), cheque.text);

  function render() {
    const raw = num.value.trim();
    const p = parseNumberText(raw);
    if (!raw) { ctx.error('Type a number to spell out.'); list.hidden = true; return; }
    if (!p) {
      const digits = raw.replace(/[^\d]/g, '').length;
      ctx.error(digits > MAX_DIGITS && /^[\d,.\s+-]+$/.test(raw) ? `That number is too long. This tool spells out up to ${MAX_DIGITS} digits before the decimal point.` : 'Type a number using digits, for example 1250 or 12,34,567.50.');
      num.setAttribute('aria-invalid', 'true'); list.hidden = true; return;
    }
    ctx.error(null); num.removeAttribute('aria-invalid'); list.hidden = false;
    const opts = { and: s.and };
    cardinal.text.textContent = sentenceCase(numberToWords(p, 'intl', opts));
    cardinal.extra.textContent = `${p.negative ? '-' : ''}${groupDigits(p.intStr, 'intl')}${p.frac ? `.${p.frac}` : ''}`;
    if (!p.negative && !p.frac) {
      ordinal.el.hidden = false;
      ordinal.text.textContent = sentenceCase(toOrdinalWords(numberToWords(p, 'intl', opts)));
      ordinal.extra.textContent = ordinalSuffix(p.int);
    } else ordinal.el.hidden = true;
    indian.text.textContent = sentenceCase(numberToWords(p, 'indian', opts));
    indian.extra.textContent = `${p.negative ? '-' : ''}${groupDigits(p.intStr, 'indian')}${p.frac ? `.${p.frac}` : ''}`;
    const cur = CURRENCIES.find((c) => c.code === s.currency) || CURRENCIES[0];
    const cw = chequeWords(p, cur, s.style as 'words' | 'fraction', opts);
    cheque.text.textContent = cw || 'Cheques cannot be written for a negative amount.';
    cheque.extra.textContent = cw && p.frac.length > 2 ? 'Rounded to 2 decimal places for the cheque.' : 'Check your bank’s rules: some ask for the amount to end with "Only".';
    say();
  }
  const say = debounce(() => { if (!list.hidden) announce(cardinal.text.textContent || ''); }, 900);
  num.addEventListener('input', debounce(render, 80));

  const list = h('div', { class: 'ev-nw__list', 'aria-live': 'polite' }, cardinal.el, ordinal.el, indian.el, cheque.el);
  root.append(h('style', null, css),
    h('div', { class: 'panel stack' }, field('Number', num, 'Whole numbers up to 21 digits, with decimals if you like.'), andBox),
    list);
  render();
}
