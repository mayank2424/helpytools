import type { ToolContext } from '../../kit/types';
import { h, field, input, select, copyButton, debounce, announce } from '../../kit/dom';
import { typeScale, cssVars, RATIOS } from './logic';

const css = `
.dv-ts { display: grid; gap: 16px; }
.dv-ts__opts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); gap: 14px; }
.dv-ts__rows { display: grid; gap: 2px; list-style: none; margin: 0; padding: 0; }
.dv-ts__row { display: grid; grid-template-columns: 110px minmax(0, 1fr); gap: 16px; align-items: baseline; padding: 10px 0; border-bottom: 1px solid var(--line); }
.dv-ts__row:last-child { border-bottom: 0; }
.dv-ts__meta { font: 500 12.5px/1.4 var(--mono); color: var(--ink-2); }
.dv-ts__meta b { display: block; color: var(--ink); }
.dv-ts__sample { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; line-height: 1.15; font-weight: 600; letter-spacing: -0.01em; }
.dv-ts__css { margin: 0; padding: 14px; border-radius: 14px; background: var(--surface-2); font: 13px/1.6 var(--mono); overflow: auto; white-space: pre; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const base = input({ type: 'number', value: '16', min: '8', max: '40', step: '1', inputmode: 'decimal', 'data-ts-base': '' });
  const ratio = select(RATIOS.map((r) => ({ value: String(r.value), label: r.label })), '1.25', () => render());
  const sample = input({ type: 'text', value: 'The quick brown fox jumps', 'data-ts-sample': '' });
  const rows = h('ul', { class: 'dv-ts__rows', 'aria-label': 'Sizes' });
  const code = h('pre', { class: 'dv-ts__css', 'data-ts-css': '' });
  let text = '';

  function render() {
    const b = Number(base.value);
    const scale = typeScale(b, Number(ratio.value));
    if (!scale.length) { ctx.error('Type a base size above 0, such as 16.'); rows.replaceChildren(); code.textContent = ''; return; }
    ctx.error(null);
    rows.replaceChildren(...scale.map((s) => h('li', { class: 'dv-ts__row' },
      h('span', { class: 'dv-ts__meta' }, h('b', null, `${s.rem} rem`), `${s.px} px · step ${s.step}`),
      h('span', { class: 'dv-ts__sample', style: `font-size:${s.px}px` }, sample.value || 'Sample text'))));
    text = cssVars(scale);
    code.textContent = text;
  }
  const live = debounce(() => { render(); announce('Scale updated'); }, 120);
  base.addEventListener('input', live);
  sample.addEventListener('input', debounce(render, 80));

  root.append(h('style', null, css), h('div', { class: 'dv-ts' },
    h('div', { class: 'panel dv-ts__opts' }, field('Base size (px)', base), field('Ratio', ratio), field('Preview text', sample)),
    h('div', { class: 'panel' }, rows),
    h('div', { class: 'panel stack' }, code, h('div', { class: 'row' }, copyButton(() => text, 'Copy CSS')))));
  render();
}
