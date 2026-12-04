import type { ToolContext } from '../../kit/types';
import { h, button, checkbox, field, input, debounce, announce } from '../../kit/dom';
import { loadJson, saveJson, sources } from '../diskdebt/mackit';
import { css } from '../token-counter/aikit';
import { PRICES, type ModelPrice } from './prices';
import { cost, money, parsePrice, type Usage } from './logic';

const KEY = 'helpytools:llm-cost:v1';
const DEFAULT_PICK = ['claude-sonnet-5.5', 'claude-haiku-5.5', 'gpt-6.2-sol', 'gpt-6-luna', 'gemini-3.8-flash', 'gemini-4-neon'];

type Override = Partial<Pick<ModelPrice, 'input' | 'cachedInput' | 'cacheWrite' | 'output'>>;
interface Saved { usage?: Partial<Usage>; picked?: string[]; overrides?: Record<string, Override> }

const CSS = `
.lc-models { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 4px 16px; }
.lc-models h3 { grid-column: 1 / -1; font: 500 13px/1.3 var(--mono); color: var(--muted); margin-top: 8px; }
.lc-res td, .lc-res th { white-space: nowrap; }
.lc-res td:not(:first-child), .lc-res th:not(:first-child) { text-align: right; font-family: var(--mono); }
.lc-res tr:first-child td { font-weight: 600; }
.lc-edit input { width: 84px; min-height: 36px; padding: 4px 6px; }
.lc-edit td { vertical-align: middle; }
.lc-edit summary, .lc-src summary { cursor: pointer; min-height: 36px; font-weight: 600; }
.lc-tag { font: 500 11px/1 var(--mono); color: var(--amber-text); background: var(--amber-soft); padding: 2px 6px; border-radius: 4px; margin-left: 6px; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const saved = loadJson<Saved>(KEY, {});
  const usage: Usage = { input: 2000, cached: 0, cacheWrite: 0, output: 500, callsPerDay: 1000, daysPerMonth: 30, ...saved.usage };
  const picked = new Set(saved.picked && saved.picked.length ? saved.picked : DEFAULT_PICK);
  const overrides: Record<string, Override> = saved.overrides || {};
  const persist = () => saveJson(KEY, { usage, picked: [...picked], overrides });

  const all = () => PRICES.flatMap((p) => p.models.map((m) => ({ provider: p.provider, ...m, ...overrides[m.id] })));

  const num = (label: string, k: keyof Usage, hint?: string) => {
    const el = input({ type: 'number', min: '0', step: 'any', inputmode: 'decimal', value: String(usage[k]) });
    el.addEventListener('input', () => { const v = Number(el.value); usage[k] = Number.isFinite(v) && v >= 0 ? v : 0; later(); });
    return field(label, el, hint);
  };

  const results = h('div', { class: 'table-wrap' });
  const summary = h('p', { class: 'muted', 'aria-live': 'polite' });

  const modelBoxes = h('div', { class: 'lc-models', role: 'group', 'aria-label': 'Models to compare' },
    PRICES.map((p) => [h('h3', null, p.provider), ...p.models.map((m) => checkbox(m.name, picked.has(m.id), (on) => { if (on) picked.add(m.id); else picked.delete(m.id); later(); }))]));

  const editBody = h('tbody');
  const priceInput = (m: ModelPrice, k: keyof Override, label: string) => {
    const v = (overrides[m.id]?.[k] !== undefined ? overrides[m.id][k] : m[k]) as number | null;
    const el = input({ type: 'number', min: '0', step: 'any', inputmode: 'decimal', value: v === null ? '' : String(v), 'aria-label': `${m.name} ${label}` });
    el.addEventListener('input', () => {
      const n = parsePrice(el.value);
      if ((k === 'input' || k === 'output') && n === null) return;
      overrides[m.id] = { ...overrides[m.id], [k]: n };
      later();
    });
    return h('td', null, el);
  };
  const paintEdit = () => {
    editBody.replaceChildren(...PRICES.flatMap((p) => p.models.map((m) => h('tr', null,
      h('td', null, m.name, overrides[m.id] ? h('span', { class: 'lc-tag' }, 'edited') : null),
      priceInput(m, 'input', 'input price'), priceInput(m, 'cachedInput', 'cached input price'), priceInput(m, 'cacheWrite', 'cache write price'), priceInput(m, 'output', 'output price')))));
  };
  paintEdit();
  const resetBtn = button('Reset to the official prices', () => { for (const k of Object.keys(overrides)) delete overrides[k]; paintEdit(); run(); announce('Prices reset.'); }, 'ghost', { class: 'btn--sm' });

  function run() {
    ctx.error(null);
    persist();
    if (usage.cached + usage.cacheWrite > usage.input) ctx.error('Cached and cache-write tokens are part of the input, so together they cannot be more than the input tokens.');
    const rows = all().filter((m) => picked.has(m.id)).map((m) => ({ m, c: cost(m, usage) })).sort((a, b) => a.c.perMonth - b.c.perMonth);
    if (!rows.length) { results.replaceChildren(h('p', { class: 'muted' }, 'Tick at least one model below.')); summary.textContent = ''; return; }
    results.replaceChildren(h('table', { class: 'table lc-res', 'aria-label': 'Cost by model, cheapest first' },
      h('thead', null, h('tr', null, ['Model', 'Per call', 'Per day', 'Per month', 'Per year'].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', null, rows.map(({ m, c }) => h('tr', { 'data-model': m.id },
        h('td', null, m.name, overrides[m.id] ? h('span', { class: 'lc-tag' }, 'edited') : null, m.note ? h('div', { class: 'ai-note', style: 'white-space:normal;font-weight:400' }, m.note) : null),
        h('td', null, money(c.perCall)), h('td', null, money(c.perDay)), h('td', { 'data-month': '' }, money(c.perMonth)), h('td', null, money(c.perYear)))))));
    const cheap = rows[0]; const dear = rows[rows.length - 1];
    summary.textContent = rows.length > 1
      ? `${cheap.m.name} is cheapest at ${money(cheap.c.perMonth)} a month; ${dear.m.name} costs ${money(dear.c.perMonth)}.`
      : `${cheap.m.name}: ${money(cheap.c.perMonth)} a month.`;
    announce(summary.textContent);
  }
  const later = debounce(run, 150);

  root.append(css('llm-cost-calculator', CSS),
    h('div', { class: 'split' },
      h('div', { class: 'stack' },
        h('div', { class: 'grid-2' },
          num('Input tokens per call', 'input', 'Everything you send: system prompt, history, documents.'),
          num('Output tokens per call', 'output'),
          num('Of the input, cached reads', 'cached', 'Tokens read from the prompt cache.'),
          num('Of the input, cache writes', 'cacheWrite', 'Tokens written to the cache on this call.'),
          num('Calls per day', 'callsPerDay'),
          num('Days per month', 'daysPerMonth'))),
      h('div', { class: 'stack' }, summary, results)),
    h('section', { class: 'stack' }, h('h2', { class: 'mk-h3' }, 'Models'), modelBoxes),
    h('details', { class: 'lc-edit stack' }, h('summary', null, 'Edit prices (USD per 1M tokens)'),
      h('p', { class: 'ai-note' }, 'Change any price to match your contract or a newer price list. Edits stay in this browser. Leave a cache field empty when the model has no such price; then those tokens are charged at the input price.'),
      h('div', { class: 'table-wrap' }, h('table', { class: 'table', 'aria-label': 'Prices per model' },
        h('thead', null, h('tr', null, ['Model', 'Input', 'Cached input', 'Cache write', 'Output'].map((t) => h('th', { scope: 'col' }, t)))), editBody)),
      h('div', { class: 'row' }, resetBtn)),
    h('details', { class: 'lc-src stack', open: true }, h('summary', null, 'Where the prices come from'),
      h('p', { class: 'ai-note' }, 'Standard (not batch) API prices in US dollars, copied from each provider\'s official pricing page. Taxes, batch discounts, regional surcharges, long-context rates and tool fees are not included.'),
      ...PRICES.map((p) => h('div', { class: 'stack', style: 'gap:2px' }, sources([{ label: `${p.provider} pricing`, href: p.url }], p.checked), p.note ? h('p', { class: 'ai-note' }, p.note) : null))));
  run();
}
