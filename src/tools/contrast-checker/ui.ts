import type { ToolContext } from '../../kit/types';
import { h, button, announce } from '../../kit/dom';
import { css } from '../json-formatter/devkit';
import { formats, NOT_A_COLOUR } from '../color-converter/logic';
import { colorField, COLOR_FIELD_CSS } from '../color-converter/widgets';
import { contrastRatio, showRatio, checks, suggest } from './logic';

const CSS = COLOR_FIELD_CSS + `
.ct-inputs { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); gap: 12px; align-items: end; }
@media (max-width: 640px) { .ct-inputs { grid-template-columns: 1fr; } }
.ct-ratio { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: baseline; }
.ct-preview { border-radius: 8px; border: 1px solid var(--rule); padding: 20px; display: flex; flex-direction: column; gap: 10px; }
.ct-preview .n { font-size: 16px; line-height: 1.5; }
.ct-preview .l { font-size: 24px; line-height: 1.3; }
.ct-preview .b { font-size: 18.66px; font-weight: 700; }
.ct-preview .ui { display: inline-flex; align-items: center; min-height: 40px; padding: 0 14px; border-radius: 8px; border: 2px solid currentColor; font-weight: 600; align-self: flex-start; }
.ct-suggest { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const onInvalid = (raw: string) => { if (raw.trim()) ctx.error(NOT_A_COLOUR(raw.trim())); };
  const fg = colorField('Text colour', '#4a463d', () => paint(), onInvalid);
  const bg = colorField('Background colour', '#fbf9f4', () => paint(), onInvalid);
  const swap = button('Swap', () => { const a = fg.text.value, b = bg.text.value; fg.set(b); bg.set(a); paint(); }, 'ghost');
  const example = button('Try an example', () => { fg.set('#767676'); bg.set('#ffffff'); paint(); }, 'ghost', { class: 'btn--sm' });

  const ratioEl = h('output', { class: 'big-num', 'aria-label': 'Contrast ratio' });
  const verdict = h('p', { style: 'font-size:17px' });
  const tbody = h('tbody');
  const table = h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, h('thead', null, h('tr', null, h('th', null, 'Check'), h('th', null, 'Needs'), h('th', null, 'Result'))), tbody));
  const prevText = h('div', { class: 'ct-preview', role: 'group', 'aria-label': 'Preview of the text on the background' },
    h('p', { class: 'n' }, 'Normal text at 16px. The quick brown fox jumps over the lazy dog.'),
    h('p', { class: 'l' }, 'Large text at 24px'),
    h('p', { class: 'b' }, 'Bold large text at 18.66px'),
    h('span', { class: 'ui' }, 'Button outline'));
  const suggestBox = h('div', { class: 'stack', style: 'gap:8px' });

  function paint() {
    if (!fg.valid() || !bg.valid()) return;
    ctx.error(null);
    const f = fg.value(), b = bg.value();
    const ratio = contrastRatio(f, b);
    const shown = showRatio(ratio);
    ratioEl.textContent = shown;
    const list = checks(ratio);
    tbody.replaceChildren(...list.map((c) => h('tr', null, h('td', null, c.label), h('td', { class: 'mono' }, `${c.need}:1`),
      h('td', null, h('span', { class: c.pass ? 'dv-ok' : 'dv-bad' }, c.pass ? 'Pass' : 'Fail')))));
    const aa = list[0].pass, aaa = list[2].pass;
    verdict.textContent = aaa ? 'Passes AAA for all text sizes.' : aa ? 'Passes AA for all text. AAA needs 7:1 for normal text.' : list[1].pass ? 'Only passes for large text and interface parts.' : 'Fails for text of any size.';
    prevText.style.color = formats(f).rgb;
    prevText.style.background = formats(b).rgb;
    const opaque = b.a < 1 ? 'The background is translucent, so it was measured over white.' : '';
    suggestBox.replaceChildren();
    if (!aaa) {
      const items: [string, number][] = [['AA', 4.5], ['AAA', 7]];
      const row = h('div', { class: 'ct-suggest' }, h('span', { class: 'label' }, 'Nearest passing text colour'));
      for (const [lvl, t] of items) {
        if (lvl === 'AA' && aa) continue;
        const s = suggest(f, b, t);
        if (!s) { row.append(h('span', { class: 'muted' }, `${lvl}: no text colour reaches ${t}:1 on this background`)); continue; }
        row.append(button(`${lvl}: use ${s}`, () => { fg.set(s); paint(); }, 'ghost', { class: 'btn--sm' }));
      }
      suggestBox.append(row);
    }
    if (opaque) suggestBox.append(h('p', { class: 'muted dv-small' }, opaque));
    announce(`Contrast ${shown}. ${verdict.textContent}`);
  }

  root.append(
    css('contrast-checker', CSS),
    h('div', { class: 'row', style: 'justify-content:flex-end' }, example),
    h('div', { class: 'ct-inputs' }, fg.el, swap, bg.el),
    h('div', { class: 'split' },
      h('div', { class: 'stack' }, h('div', { class: 'ct-ratio' }, ratioEl), verdict, table, suggestBox),
      prevText),
  );
  paint();
}
