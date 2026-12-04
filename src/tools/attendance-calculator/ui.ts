import type { ToolContext } from '../../kit/types';
import { h, field, input, announce, debounce } from '../../kit/dom';
import { attendance } from './logic';

const css = `
.ev-att { display: grid; gap: 16px; }
.ev-att__inputs { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr)); gap: 12px; }
.ev-att__inputs .input { font-family: var(--mono); }
.ev-att__res { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); gap: 12px; }
.ev-att__card { display: flex; flex-direction: column; gap: 6px; padding: 16px; border-radius: 16px; background: var(--surface-2); }
.ev-att__k { font-size: 13px; color: var(--ink-2); font-weight: 500; }
.ev-att__v { font: 700 clamp(26px, 4vw, 34px)/1.05 var(--mono); letter-spacing: -0.02em; color: var(--ink); }
.ev-att__card.is-good .ev-att__v { color: var(--cat-everyday, var(--accent)); }
.ev-att__card.is-warn .ev-att__v { color: var(--accent-ink); }
.ev-att__bar { height: 10px; border-radius: 5px; background: color-mix(in srgb, var(--ink) 10%, transparent); position: relative; overflow: hidden; }
.ev-att__fill { position: absolute; inset: 0 auto 0 0; border-radius: 5px; background: var(--accent); transition: width .3s ease; }
.ev-att__mark { position: absolute; top: -3px; bottom: -3px; width: 2px; background: var(--ink); }
.ev-att__note { font-size: 14px; color: var(--ink-2); }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const ia = input({ type: 'text', inputmode: 'numeric', value: '36', autocomplete: 'off', 'data-att-attended': '' });
  const it = input({ type: 'text', inputmode: 'numeric', value: '40', autocomplete: 'off', 'data-att-total': '' });
  const ip = input({ type: 'text', inputmode: 'decimal', value: '75', autocomplete: 'off', 'data-att-target': '' });
  const pct = h('output', { class: 'ev-att__v', 'data-att-percent': '' });
  const main = h('output', { class: 'ev-att__v', 'data-att-result': '' });
  const mainK = h('span', { class: 'ev-att__k' });
  const card2 = h('div', { class: 'ev-att__card' }, mainK, main);
  const fill = h('span', { class: 'ev-att__fill' });
  const mark = h('span', { class: 'ev-att__mark', 'aria-hidden': 'true' });
  const note = h('p', { class: 'ev-att__note', 'aria-live': 'polite' });
  const say = debounce((m: string) => announce(m), 900);
  const num = (s: string) => { const t = s.trim().replace(/%$/, ''); return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN; };

  const render = (user = true) => {
    const a = num(ia.value), t = num(it.value), p = num(ip.value);
    const r = attendance(a, t, p);
    if (!r.ok) {
      pct.textContent = '-'; main.textContent = '-'; mainK.textContent = 'Classes';
      card2.className = 'ev-att__card'; fill.style.width = '0';
      note.textContent = a > t ? 'Attended cannot be more than classes held.' : 'Type whole numbers, and a target between 1 and 100.';
      return;
    }
    pct.textContent = `${r.percent}%`;
    fill.style.width = `${Math.min(100, r.percent)}%`;
    mark.style.left = `calc(${Math.min(100, p)}% - 1px)`;
    if (r.mustAttend === 0) {
      mainK.textContent = 'Classes you can miss'; main.textContent = String(r.canMiss); card2.className = 'ev-att__card is-good';
      note.textContent = r.canMiss === 0 ? `You are right at ${p}%. Missing the next class would take you below it.` : `You can miss the next ${r.canMiss} ${r.canMiss === 1 ? 'class' : 'classes'} and still be at or above ${p}%.`;
    } else if (!Number.isFinite(r.mustAttend)) {
      mainK.textContent = 'Classes to attend'; main.textContent = 'Not possible'; card2.className = 'ev-att__card is-warn';
      note.textContent = 'Once a class is missed, attendance can get close to 100% but never back to it.';
    } else {
      mainK.textContent = 'Classes to attend in a row'; main.textContent = String(r.mustAttend); card2.className = 'ev-att__card is-warn';
      note.textContent = `Attend the next ${r.mustAttend} ${r.mustAttend === 1 ? 'class' : 'classes'} without missing any to reach ${p}%.`;
    }
    if (user) say(`${r.percent}%. ${note.textContent}`);
  };
  const onInput = debounce(() => render(), 80);
  [ia, it, ip].forEach((el) => el.addEventListener('input', onInput));
  root.append(h('style', null, css), h('div', { class: 'ev-att' },
    h('section', { class: 'panel' }, h('div', { class: 'ev-att__inputs' }, field('Classes attended', ia), field('Classes held', it), field('Target attendance (%)', ip))),
    h('div', { class: 'ev-att__res' },
      h('div', { class: 'ev-att__card' }, h('span', { class: 'ev-att__k' }, 'Your attendance'), pct, h('div', { class: 'ev-att__bar', role: 'presentation' }, fill, mark)),
      card2),
    note));
  render(false);
  void ctx;
}
