import type { ToolContext } from '../../kit/types';
import { h, button, progress, dropZone, announce } from '../../kit/dom';
import { formatBytes, formatDuration, plural } from '../../kit/format';
import { runJob, isAbort } from '../../kit/job';
import { css, folderPicker, hasDirPicker, sources, type PickedFolder } from '../diskdebt/mackit';
import { compact, usd, totalTokens, PRICES_CHECKED, PRICES_SOURCE, type Bucket } from './logic';
import type { UsageInput, UsageOutput } from './worker';

const CSS = `
.cu-chart { display: flex; align-items: flex-end; gap: 2px; height: 160px; padding: 10px 10px 0; background: var(--paper-2); border: 1px solid var(--rule); border-radius: 8px; overflow: hidden; }
.cu-chart span { flex: 1 1 0; min-width: 2px; background: var(--ink-2); border-radius: 2px 2px 0 0; }
.cu-chart span.is-max { background: var(--amber); }
.cu-axis { display: flex; justify-content: space-between; font: 400 12px/1.3 var(--mono); color: var(--muted); }
.cu-table td, .cu-table th { white-space: nowrap; }
.cu-table td.num, .cu-table th.num { text-align: right; font-family: var(--mono); font-size: 13px; }
.cu-table td.name { white-space: normal; word-break: break-all; font-family: var(--mono); font-size: 13px; min-width: 160px; }
.cu-tip { font-size: 14px; color: var(--muted); max-width: 68ch; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const prog = progress();
  let ctrl: AbortController | null = null;
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  const results = h('div', { class: 'stack', hidden: true, style: 'gap:22px' });

  const drop = dropZone({
    accept: ['.jsonl'], multiple: true, label: 'Drop Claude Code .jsonl session logs',
    hint: 'or click to choose files. They are read here and never uploaded.',
    onFiles: (files) => run({ kind: 'files', files, paths: files.map((f) => f.name) }, `${plural(files.length, 'file')}`),
    onReject: (bad) => ctx.error(`${bad[0].name} is not a Claude Code session log. Logs are .jsonl files inside ~/.claude/projects.`),
  });
  const picker = folderPicker({
    label: 'Choose the projects folder', variant: 'ghost', onError: (m) => ctx.error(m),
    onPick: (p: PickedFolder) => (p.kind === 'handle'
      ? run({ kind: 'handle', handle: p.handle }, p.name)
      : run({ kind: 'files', files: p.files, paths: p.files.map((f) => (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name) }, p.name)),
  });

  const intro = h('section', { class: 'stack' },
    h('p', { style: 'max-width:68ch' }, 'Claude Code keeps a log of every session on your Mac in ~/.claude/projects, one folder per project. Choose that folder to see your tokens by day, project and model. It is read in this tab only.'),
    h('div', { class: 'row' }, picker.el, cancel),
    h('p', { class: 'cu-tip' }, 'The folder is hidden. In the folder picker, press Cmd Shift . (period) to show hidden folders, open your home folder, then .claude, and choose projects.',
      hasDirPicker() ? '' : ' This browser lists every file first, so a big folder takes a little longer.'),
    drop, prog.el);

  async function run(input: UsageInput, label: string) {
    ctx.reset(); ctx.error(null);
    ctrl = new AbortController(); cancel.hidden = false; prog.busy('Reading');
    try {
      const out = await runJob<UsageOutput>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), input, {
        signal: ctrl.signal, onProgress: (v, l) => (v < 0 ? prog.busy(l) : prog.set(v, l)),
      });
      if (!out.logFiles) { results.hidden = true; ctx.error(`${label} has no .jsonl session logs. Choose ~/.claude/projects, or drop .jsonl files from it.`); return; }
      if (!out.result.messages) { results.hidden = true; ctx.error(`Read ${plural(out.logFiles, 'log file')}, but found no token usage in them. Are these Claude Code session logs?`); return; }
      paint(out);
    } catch (e) {
      if (!isAbort(e)) ctx.error(`The logs could not be read: ${e instanceof Error ? e.message : String(e)}`);
    } finally { prog.hide(); cancel.hidden = true; ctrl = null; }
  }

  function paint(out: UsageOutput) {
    const r = out.result;
    const t = r.totals;
    const priced = t.messages - t.unpriced;
    const costText = priced ? usd(t.cost) : 'Not priced';
    const stat = (label: string, value: string, attr?: string) => h('div', { class: 'stat' }, h('span', null, label), h('b', attr ? { [`data-${attr}`]: '' } : null, value));
    results.hidden = false;
    results.replaceChildren(
      h('div', { class: 'stat-row' },
        stat('Total tokens', compact(totalTokens(t)), 'total'), stat('Input', compact(t.input), 'input'), stat('Output', compact(t.output), 'output'),
        stat('Cache writes', compact(t.write5m + t.write1h), 'write'), stat('Cache reads', compact(t.read), 'read'),
        stat('At API prices', costText, 'cost'), stat('Sessions', r.sessions.toLocaleString('en-US'), 'sessions'), stat('Folder size', formatBytes(out.folderBytes), 'folder')),
      h('p', { class: 'muted', style: 'font-size:14px' },
        `${r.firstDay === r.lastDay ? r.firstDay : `${r.firstDay} to ${r.lastDay}`}. ${plural(out.logFiles, 'log file')} (${formatBytes(out.logBytes)}) of ${plural(out.fileCount, 'file')}, read in ${formatDuration(out.ms)}. `,
        `${plural(r.messages, 'API response')} counted${r.duplicates ? `; ${r.duplicates.toLocaleString('en-US')} repeated log lines for the same response were counted once` : ''}${r.subagentMessages ? `; ${r.subagentMessages.toLocaleString('en-US')} from subagents` : ''}.`),
      dayChart(r.byDay),
      table('By model', 'cu-model', r.byModel, (b) => b.key, true),
      table('By project', 'cu-project', r.byProject.slice(0, 25), (b) => b.key, true),
      table('Biggest sessions', 'cu-sessions', r.topSessions, (b) => `${new Date((b as Bucket & { start: number }).start).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} · ${(b as Bucket & { project: string }).project}`, true),
      h('section', { class: 'notice stack', style: 'gap:6px', 'aria-label': 'About the cost' },
        h('p', null, `The cost is an estimate at Anthropic's API prices per million tokens (input, cache writes for 5 minutes and 1 hour, cache reads, output), checked ${PRICES_CHECKED}. On a Pro or Max plan you pay the plan price instead, so this shows what the same work would cost through the API.`),
        r.unpricedModels.length ? h('p', null, `Not priced (no verified price): ${r.unpricedModels.join(', ')}. Their tokens are counted but not in the cost.`) : null,
        sources([{ label: 'Anthropic: Claude API pricing', href: PRICES_SOURCE }], PRICES_CHECKED)),
    );
    ctx.statement({
      title: 'Claude Code usage statement',
      lines: [
        { label: 'Days', value: `${r.byDay.length}` },
        { label: 'Sessions', value: r.sessions.toLocaleString('en-US') },
        { label: 'Input tokens', value: compact(t.input) },
        { label: 'Output tokens', value: compact(t.output) },
        { label: 'Cache writes', value: compact(t.write5m + t.write1h) },
        { label: 'Cache reads', value: compact(t.read) },
        { label: 'Top model', value: r.byModel[0]?.key.replace(/^claude-/, '') || 'none' },
        { label: 'At API prices', value: priced ? `${usd(t.cost)}${t.unpriced ? ' +' : ''}` : 'not priced' },
      ],
      total: { label: 'TOTAL TOKENS', value: compact(totalTokens(t)) },
      note: `${r.firstDay === r.lastDay ? r.firstDay : `${r.firstDay} to ${r.lastDay}`}. Read from local logs.`,
    });
    announce(`${compact(totalTokens(t))} tokens over ${plural(r.sessions, 'session')}.`);
  }

  function dayChart(days: Bucket[]): HTMLElement {
    const last = days.slice(-90);
    const max = Math.max(1, ...last.map(totalTokens));
    const maxDay = last.reduce((a, b) => (totalTokens(b) > totalTokens(a) ? b : a), last[0]);
    return h('section', { class: 'stack', 'aria-labelledby': 'cu-days' },
      h('h2', { class: 'mk-h3', id: 'cu-days' }, last.length < days.length ? 'By day (last 90 active days)' : 'By day'),
      h('div', { class: 'cu-chart', role: 'img', 'aria-label': `Tokens per day. Busiest day ${maxDay.key} with ${compact(totalTokens(maxDay))} tokens.` },
        last.map((d) => h('span', { class: d === maxDay ? 'is-max' : '', style: `height:${Math.max(1, (totalTokens(d) / max) * 100)}%`, title: `${d.key}: ${compact(totalTokens(d))} tokens` }))),
      h('div', { class: 'cu-axis', 'aria-hidden': 'true' }, h('span', null, last[0].key), h('span', null, last.at(-1)!.key)),
      h('details', null, h('summary', { class: 'btn btn--ghost btn--sm', style: 'width:max-content' }, 'Show the daily table'),
        h('div', { style: 'margin-top:12px' }, tableEl('Daily usage', [...days].reverse(), (b) => b.key))));
  }

  function table(title: string, idAttr: string, rows: Bucket[], name: (b: Bucket) => string, _cost: boolean): HTMLElement {
    return h('section', { class: 'stack', 'aria-labelledby': idAttr }, h('h2', { class: 'mk-h3', id: idAttr }, title), tableEl(title, rows, name));
  }

  function tableEl(label: string, rows: Bucket[], name: (b: Bucket) => string): HTMLElement {
    return h('div', { class: 'table-wrap' }, h('table', { class: 'table cu-table', 'aria-label': label },
      h('thead', null, h('tr', null, ['Name', 'Responses', 'Input', 'Output', 'Cache writes', 'Cache reads', 'Total', 'API price'].map((c, i) => h('th', { class: i ? 'num' : '' }, c)))),
      h('tbody', null, rows.map((b) => h('tr', null,
        h('td', { class: 'name' }, name(b)),
        h('td', { class: 'num' }, b.messages.toLocaleString('en-US')),
        h('td', { class: 'num' }, compact(b.input)), h('td', { class: 'num' }, compact(b.output)),
        h('td', { class: 'num' }, compact(b.write5m + b.write1h)), h('td', { class: 'num' }, compact(b.read)),
        h('td', { class: 'num' }, compact(totalTokens(b))),
        h('td', { class: 'num' }, b.messages === b.unpriced ? 'n/a' : `${usd(b.cost)}${b.unpriced ? ' +' : ''}`))))));
  }

  root.append(css('claude-code-usage', CSS), intro, results);
  if (ctx.initialFiles.length) {
    const logs = ctx.initialFiles.filter((f) => f.name.toLowerCase().endsWith('.jsonl'));
    if (logs.length) run({ kind: 'files', files: logs, paths: logs.map((f) => f.name) }, plural(logs.length, 'file'));
  }
}
