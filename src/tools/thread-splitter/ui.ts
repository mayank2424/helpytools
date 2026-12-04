import type { ToolContext } from '../../kit/types';
import { h, field, input, select, textarea, copyButton, debounce, announce } from '../../kit/dom';
import { LIMITS, splitThread, count } from './logic';

const css = `
.so-th { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 16px; align-items: start; }
.so-th textarea { min-height: 320px; }
.so-th__opts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr)); gap: 12px; align-items: end; }
.so-th__chk { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; font-size: 14.5px; }
.so-th__list { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.so-th__post { display: grid; gap: 10px; padding: 14px; border: 1px solid var(--line); border-radius: 16px; background: var(--surface); }
.so-th__text { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font-size: 15px; line-height: 1.5; }
.so-th__foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.so-th__n { font: 600 12.5px/1 var(--mono); color: var(--ink-2); }
@media (max-width: 800px) { .so-th { grid-template-columns: minmax(0, 1fr); } }
`;

export function mount(root: HTMLElement, _ctx: ToolContext) {
  const text = textarea({ 'data-th-text': '', 'aria-label': 'Your long post', placeholder: 'Paste or type your long post here.' });
  const where = select([...LIMITS.map((l) => ({ value: l.id, label: l.label })), { value: 'custom', label: 'Custom limit' }], 'x', () => { sync(); render(); });
  const custom = input({ type: 'number', min: '20', max: '5000', value: '280', inputmode: 'numeric', 'data-th-limit': '' });
  const customField = field('Characters per post', custom);
  const numbered = h('input', { type: 'checkbox', checked: true, 'data-th-num': '' }) as HTMLInputElement;
  const status = h('p', { class: 'muted', style: 'font-size:14px', 'aria-live': 'polite', 'data-th-status': '' });
  const list = h('ol', { class: 'so-th__list', 'aria-label': 'Posts' });
  let all = '';

  const limit = () => where.value === 'custom' ? Number(custom.value) : LIMITS.find((l) => l.id === where.value)!.limit;
  const sync = () => { customField.hidden = where.value !== 'custom'; };
  function render() {
    const max = limit();
    const parts = splitThread(text.value, max, numbered.checked);
    all = parts.join('\n\n');
    status.textContent = !text.value.trim() ? 'Your posts will show here.' : !parts.length ? 'Set a limit of at least 20 characters.' : `${parts.length} ${parts.length === 1 ? 'post' : 'posts'} from ${count(text.value.trim()).toLocaleString('en-US')} characters.`;
    list.replaceChildren(...parts.map((p, i) => h('li', { class: 'so-th__post' }, h('p', { class: 'so-th__text' }, p),
      h('div', { class: 'so-th__foot' }, h('span', { class: 'so-th__n' }, `${count(p)} / ${max}`), copyButton(() => p, `Copy post ${i + 1}`)))));
  }
  const live = debounce(() => { render(); announce(status.textContent || ''); }, 150);
  text.addEventListener('input', live); custom.addEventListener('input', live); numbered.addEventListener('change', render);

  root.append(h('style', null, css), h('div', { class: 'so-th' },
    h('div', { class: 'panel stack' }, text, h('div', { class: 'so-th__opts' }, field('Posting to', where), customField, h('label', { class: 'so-th__chk' }, numbered, 'Number the posts (1/5)'))),
    h('div', { class: 'stack' }, h('div', { class: 'row', style: 'justify-content:space-between' }, status, copyButton(() => all, 'Copy all')), list)));
  sync(); render();
}
