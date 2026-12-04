import type { ToolContext } from '../../kit/types';
import { h, textarea, button, copyButton, debounce, announce } from '../../kit/dom';
import { diffJson, parseSide, show, type Change } from './logic';

const css = `
.dv-jd { display: grid; gap: 16px; }
.dv-jd__in { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.dv-jd__in label { display: grid; gap: 6px; font-weight: 600; font-size: 14px; }
.dv-jd__in textarea { min-height: 220px; font: 13px/1.5 var(--mono); white-space: pre; }
.dv-jd__sum { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.dv-jd__pill { padding: 5px 10px; border-radius: 999px; font-size: 13px; font-weight: 600; background: var(--surface-2); }
.dv-jd__list { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.dv-jd__item { display: grid; gap: 4px; padding: 10px 12px; border: 1px solid var(--line); border-left: 4px solid var(--k); border-radius: 12px; background: var(--surface); min-width: 0; }
.dv-jd__item[data-kind=added] { --k: #15803D; } .dv-jd__item[data-kind=removed] { --k: #B42318; } .dv-jd__item[data-kind=changed] { --k: #B45309; }
.dv-jd__path { font: 600 13.5px/1.4 var(--mono); overflow-wrap: anywhere; }
.dv-jd__kind { font-size: 12px; font-weight: 700; color: var(--ink-2); text-transform: uppercase; letter-spacing: .05em; }
.dv-jd__val { font: 13px/1.5 var(--mono); color: var(--ink-2); overflow-wrap: anywhere; }
@media (max-width: 720px) { .dv-jd__in { grid-template-columns: minmax(0, 1fr); } }
`;
const A = '{\n  "name": "helpy",\n  "version": 1,\n  "tags": ["pdf", "image"],\n  "beta": true\n}';
const B = '{\n  "version": 2,\n  "name": "helpy",\n  "tags": ["pdf", "video", "audio"],\n  "theme": "warm"\n}';

export function mount(root: HTMLElement, ctx: ToolContext) {
  const left = textarea({ spellcheck: 'false', 'data-jd-left': '' });
  const right = textarea({ spellcheck: 'false', 'data-jd-right': '' });
  left.value = A; right.value = B;
  const sum = h('div', { class: 'dv-jd__sum', 'aria-live': 'polite', 'data-jd-sum': '' });
  const list = h('ul', { class: 'dv-jd__list', 'aria-label': 'Changes' });
  let text = '';
  const line = (c: Change) => c.kind === 'added' ? `+ ${c.path}: ${show(c.after)}` : c.kind === 'removed' ? `- ${c.path}: ${show(c.before)}` : `~ ${c.path}: ${show(c.before)} -> ${show(c.after)}`;

  function render() {
    const a = parseSide(left.value, 'left'), b = parseSide(right.value, 'right');
    if (!a.ok || !b.ok) { ctx.error(!a.ok ? a.error : !b.ok ? b.error : null); sum.replaceChildren(); list.replaceChildren(); text = ''; return; }
    ctx.error(null);
    const d = diffJson(a.value, b.value);
    const n = (k: Change['kind']) => d.filter((c) => c.kind === k).length;
    sum.replaceChildren(...(d.length
      ? [h('strong', null, `${d.length} ${d.length === 1 ? 'difference' : 'differences'}`), h('span', { class: 'dv-jd__pill' }, `${n('changed')} changed`), h('span', { class: 'dv-jd__pill' }, `${n('added')} added`), h('span', { class: 'dv-jd__pill' }, `${n('removed')} removed`)]
      : [h('strong', null, 'No differences. The two documents hold the same data.')]));
    list.replaceChildren(...d.map((c) => h('li', { class: 'dv-jd__item', 'data-kind': c.kind },
      h('span', { class: 'dv-jd__kind' }, c.kind), h('span', { class: 'dv-jd__path' }, c.path),
      c.kind !== 'added' ? h('span', { class: 'dv-jd__val' }, `before: ${show(c.before)}`) : null,
      c.kind !== 'removed' ? h('span', { class: 'dv-jd__val' }, `after: ${show(c.after)}`) : null)));
    text = d.map(line).join('\n');
  }
  const live = debounce(() => { render(); announce(sum.textContent || ''); }, 200);
  left.addEventListener('input', live); right.addEventListener('input', live);

  root.append(h('style', null, css), h('div', { class: 'dv-jd' },
    h('div', { class: 'dv-jd__in' }, h('label', null, 'Original', left), h('label', null, 'Changed', right)),
    h('div', { class: 'panel stack' }, sum, list, h('div', { class: 'row' }, copyButton(() => text, 'Copy changes'),
      button('Swap sides', () => { const t = left.value; left.value = right.value; right.value = t; render(); }, 'ghost')))));
  render();
}
