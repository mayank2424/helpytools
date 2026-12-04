import type { ToolContext } from '../../kit/types';
import { h, button, debounce, announce } from '../../kit/dom';
import { css, textInput, textOutput } from '../json-formatter/devkit';

const EXAMPLE = 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

const CSS = `
.ua-sum { font: 600 20px/1.3 var(--sans); letter-spacing: -0.01em; }
.ua-bot { display: inline-block; margin-left: 8px; padding: 2px 8px; border-radius: 4px; background: var(--amber-soft); color: var(--amber-text); font: 600 12px/1.6 var(--mono); vertical-align: middle; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const mine = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const input = textInput('User agent string', { rows: 4, placeholder: 'Paste a user agent string here.', example: () => EXAMPLE, onInput: () => schedule() });
  input.actions.prepend(button('Use my browser', () => { input.area.value = mine; run(); }, 'ghost', { class: 'btn--sm' }));
  const summary = h('p', { class: 'ua-sum' });
  const kv = h('dl', { class: 'kv' });
  const json = textOutput('Details as JSON', { rows: 8, filename: () => 'user-agent.json', mime: 'application/json', placeholder: 'The parsed details appear here as JSON.' });
  root.append(css('user-agent-parser', CSS), input.el,
    h('section', { class: 'panel stack', 'aria-label': 'What this user agent says' }, h('span', { class: 'label' }, 'What it says'), summary, kv),
    json.el);

  const schedule = debounce(() => run(), 150);
  async function run() {
    const { parseUA } = await import('./logic');
    const r = parseUA(input.area.value);
    if (!r) { summary.textContent = 'Paste a user agent to read it.'; kv.replaceChildren(); json.set(''); ctx.error(null); return; }
    if (!r.summary) {
      summary.textContent = 'Nothing recognised.'; kv.replaceChildren(); json.set('');
      ctx.error('No browser, system or device could be recognised in this text. A user agent usually starts with Mozilla/5.0 followed by details in brackets.');
      return;
    }
    ctx.error(null);
    summary.replaceChildren(r.summary, ...(r.bot ? [h('span', { class: 'ua-bot' }, 'BOT')] : []));
    const rows: [string, string][] = [
      ['Browser', r.browser || 'Not stated'], ['Engine', r.engine || 'Not stated'], ['System', r.os || 'Not stated'],
      ['Device', r.device || 'Not stated'], ['Device type', r.deviceType || 'Not stated'], ['CPU', r.cpu || 'Not stated'],
      ['Bot or tool', r.bot ? 'Yes, this looks automated' : 'No'],
    ];
    kv.replaceChildren(...rows.flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)]));
    const { browser, cpu, device, engine, os } = r.raw;
    json.set(JSON.stringify({ ua: r.raw.ua, browser, engine, os, device, cpu, bot: r.bot }, null, 2));
    announce(r.summary);
  }
  input.area.value = mine;
  run();
}
