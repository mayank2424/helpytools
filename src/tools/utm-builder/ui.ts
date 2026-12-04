import type { ToolContext } from '../../kit/types';
import { h, field, input, copyButton, debounce } from '../../kit/dom';
import { buildUtm } from './logic';

const css = `
.so-ut { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 16px; align-items: start; }
.so-ut__out { margin: 0; padding: 14px; border-radius: 14px; background: var(--surface-2); font: 14px/1.6 var(--mono); overflow-wrap: anywhere; min-height: 3.2em; }
.so-ut__grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
@media (max-width: 800px) { .so-ut { grid-template-columns: minmax(0, 1fr); } }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const mk = (ph: string, attr: string, value = '') => input({ type: 'text', placeholder: ph, value, autocomplete: 'off', spellcheck: 'false', [attr]: '' });
  const base = mk('example.com/pricing', 'data-ut-url');
  const source = mk('newsletter', 'data-ut-source'), medium = mk('email', 'data-ut-medium'), campaign = mk('spring-sale', 'data-ut-campaign'), term = mk('optional', 'data-ut-term'), content = mk('optional', 'data-ut-content');
  const lower = h('input', { type: 'checkbox', checked: true }) as HTMLInputElement;
  const out = h('p', { class: 'so-ut__out', 'aria-live': 'polite', 'data-ut-out': '' });
  let url = '';
  function render() {
    if (!base.value.trim() && !source.value.trim()) { url = ''; out.textContent = 'Your link will show here.'; ctx.error(null); return; }
    const r = buildUtm(base.value, { source: source.value, medium: medium.value, campaign: campaign.value, term: term.value, content: content.value }, lower.checked);
    if (!r.ok) { url = ''; out.textContent = ''; ctx.error(r.error); return; }
    ctx.error(null); url = r.url; out.textContent = url;
  }
  const live = debounce(render, 120);
  [base, source, medium, campaign, term, content].forEach((i) => i.addEventListener('input', live));
  lower.addEventListener('change', render);
  root.append(h('style', null, css), h('div', { class: 'so-ut' },
    h('div', { class: 'panel stack' }, field('Page address', base),
      h('div', { class: 'so-ut__grid' }, field('Source', source, 'Where the link lives'), field('Medium', medium, 'Kind of channel'), field('Campaign', campaign, 'Your name for this push'), field('Term', term), field('Content', content, 'Tell two links apart')),
      h('label', { class: 'row' }, lower, 'Lower case with dashes (recommended)')),
    h('div', { class: 'panel stack' }, h('p', { class: 'muted', style: 'font-size:13px' }, 'Your tagged link'), out, h('div', { class: 'row' }, copyButton(() => url, 'Copy link')))));
  render();
}
