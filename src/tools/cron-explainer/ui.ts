import type { ToolContext } from '../../kit/types';
import { h, input, field, select, checkbox, button, copyButton, debounce, announce } from '../../kit/dom';
import { css } from '../json-formatter/devkit';
import { parseCron, nextRuns, describeField, fromNow, CronError } from './logic';

const PRESETS = [
  { value: '', label: 'Common schedules' },
  { value: '*/5 * * * *', label: 'Every 5 minutes' },
  { value: '0 * * * *', label: 'Every hour' },
  { value: '0 9 * * MON-FRI', label: 'Weekdays at 9:00' },
  { value: '0 0 * * *', label: 'Every day at midnight' },
  { value: '30 2 * * SUN', label: 'Sundays at 2:30' },
  { value: '0 0 1 * *', label: 'First of every month' },
  { value: '0 0 1 1 *', label: 'Once a year, 1 January' },
];

const CSS = `
.ce-desc { font: 600 clamp(20px, 3vw, 26px)/1.3 var(--sans); letter-spacing: -0.01em; }
.ce-runs { list-style: none; margin: 0; padding: 0; border: 1px solid var(--rule); border-radius: 8px; background: var(--card); }
.ce-runs li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 12px; padding: 10px 14px; border-bottom: 1px solid var(--rule); font-family: var(--mono); font-size: 14px; }
.ce-runs li:last-child { border-bottom: 0; }
.ce-runs span:last-child { color: var(--muted); }
.ce-expr { font-family: var(--mono); font-size: 18px; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let h24 = false;
  const expr = input({ class: 'input ce-expr', placeholder: '*/15 9-17 * * MON-FRI', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', inputmode: 'text' });
  expr.addEventListener('input', () => schedule());
  const presets = select(PRESETS, '', (v) => { if (v) { expr.value = v; run(); presets.value = ''; } });
  const ex = button('Try an example', () => { expr.value = '*/15 9-17 * * MON-FRI'; run(); expr.focus(); }, 'ghost', { class: 'btn--sm' });
  const clock = checkbox('24-hour clock', false, (v) => { h24 = v; run(); });
  const desc = h('p', { class: 'ce-desc' }, 'Type a cron expression to read it.');
  const copy = copyButton(() => desc.textContent || '', 'Copy description');
  const tbody = h('tbody');
  const runs = h('ol', { class: 'ce-runs', 'aria-label': 'Next five run times' });
  const tz = h('p', { class: 'muted dv-small' });
  const fieldsWrap = h('div', { class: 'table-wrap', hidden: true }, h('table', { class: 'table' },
    h('caption', { class: 'sr-only' }, 'Fields of the expression'),
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Field'), h('th', { scope: 'col' }, 'Written'), h('th', { scope: 'col' }, 'Matches'))), tbody));

  root.append(css('cron-explainer', CSS),
    h('div', { class: 'toolbar' }, h('div', { style: 'flex:1 1 280px;min-width:0' }, field('Cron expression', expr, 'Five fields: minute, hour, day of month, month, day of week. Six fields add seconds first.')), field('Presets', presets)),
    h('div', { class: 'row' }, ex, clock),
    h('section', { class: 'panel stack', 'aria-label': 'Meaning' }, h('div', { class: 'dv-head' }, h('span', { class: 'label' }, 'In plain English'), copy), desc),
    h('div', { class: 'split' },
      h('section', { class: 'stack', 'aria-label': 'Next runs' }, h('span', { class: 'label' }, 'Next 5 runs'), runs, tz),
      h('section', { class: 'stack', 'aria-label': 'Breakdown' }, h('span', { class: 'label' }, 'Breakdown'), fieldsWrap)));

  const schedule = debounce(() => run(), 150);
  async function run() {
    const text = expr.value.trim();
    if (!text) { desc.textContent = 'Type a cron expression to read it.'; runs.replaceChildren(); fieldsWrap.hidden = true; tz.textContent = ''; ctx.error(null); copy.disabled = true; return; }
    let english = '';
    try {
      const { default: cronstrue } = await import('cronstrue');
      english = cronstrue.toString(text, { use24HourTimeFormat: h24, throwExceptionOnParseError: true });
    } catch { english = ''; }
    if (expr.value.trim() !== text) return;
    try {
      const spec = parseCron(text);
      const now = new Date();
      const list = nextRuns(spec, now, 5);
      const f = new Intl.DateTimeFormat(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: spec.hasSeconds ? '2-digit' : undefined, hour12: !h24 });
      runs.replaceChildren(...(list.length ? list.map((d) => h('li', null, h('span', null, f.format(d)), h('span', null, fromNow(d, now))))
        : [h('li', null, h('span', null, 'No run in the next 8 years. Check the day and month fields.'))]));
      tz.textContent = `Times in your time zone: ${Intl.DateTimeFormat().resolvedOptions().timeZone || 'local time'}.`;
      tbody.replaceChildren(...spec.fields.map((fd) => h('tr', null, h('td', null, fd.name), h('td', { style: 'font-family:var(--mono);white-space:nowrap' }, fd.raw), h('td', null, describeField(fd)))));
      fieldsWrap.hidden = false;
      desc.textContent = english || 'Could not describe this one in words, but the run times below are exact.';
      copy.disabled = !english;
      ctx.error(null);
      announce(english);
    } catch (e) {
      runs.replaceChildren(); fieldsWrap.hidden = true; tz.textContent = '';
      desc.textContent = english || 'Not a valid cron expression yet.';
      copy.disabled = !english;
      ctx.error(e instanceof CronError ? e.message : `Could not read this expression: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
}
