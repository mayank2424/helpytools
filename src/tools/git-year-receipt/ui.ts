import type { ToolContext } from '../../kit/types';
import { h, field, button, textarea, select, dropZone, copyButton, announce, debounce } from '../../kit/dom';
import { readText } from '../../kit/files';
import { parseLog, yearsIn, yearStats, gitCommand, MONTH_NAMES, type Commit, type YearStats } from './logic';

const CSS = `
.gy .gy-cmd{display:flex;gap:8px;align-items:stretch}
.gy .gy-cmd code{flex:1;min-width:0;overflow-x:auto;white-space:nowrap;padding:12px;border:1px solid var(--rule);border-radius:8px;background:var(--paper-2);font-size:13px}
.gy .gy-months{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:4px;align-items:end;height:96px;margin:0;padding:0;list-style:none}
.gy .gy-months li{display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px;height:100%;font:400 10px/1 var(--mono);color:var(--muted)}
.gy .gy-months i{display:block;width:100%;border-radius:3px 3px 0 0;background:var(--amber);min-height:2px}
.gy .gy-big{font-size:14px;color:var(--ink-2)}
`;

const n = (x: number) => x.toLocaleString('en-US');

export function mount(root: HTMLElement, ctx: ToolContext) {
  let commits: Commit[] = [];
  let year = new Date().getFullYear();
  const yearSel = select([String(year)], String(year), (v) => { year = Number(v); render(); });
  const cmd = h('code', { 'data-cmd': '', tabindex: '0', 'aria-label': 'Command to run' }, gitCommand(year));
  const text = textarea({ rows: '6', placeholder: 'commit 3f2a...\nAuthor: ...\nDate:   2026-03-02 23:10:00 +0530\n\n    Your message\n\n 3 files changed, 120 insertions(+)', 'data-log': '' });
  const out = h('div', { class: 'stack', hidden: true, 'aria-live': 'polite' });
  const yearField = field('Year', yearSel);
  yearField.hidden = true;

  async function take(sources: { name: string; text: string }[]) {
    const joined = sources.map((s) => s.text).join('\n');
    try {
      commits = parseLog(joined);
      ctx.error(null);
      const ys = yearsIn(commits);
      yearSel.replaceChildren(...ys.slice().sort((a, b) => b - a).map((y) => h('option', { value: String(y) }, String(y))));
      year = ys[0];
      yearSel.value = String(year);
      yearField.hidden = ys.length < 2;
      render();
      announce(`Read ${commits.length} commits.`);
    } catch (e) {
      commits = []; out.hidden = true;
      ctx.error(e instanceof Error ? e.message : String(e));
    }
  }

  function render() {
    ctx.reset();
    const s = yearStats(commits, year);
    const max = Math.max(1, ...s.byMonth);
    out.hidden = false;
    out.replaceChildren(
      h('div', { class: 'stat-row' }, stat(n(s.commits), 'commits'), stat(n(s.activeDays), 'active days'), stat(`+${n(s.ins)}`, 'lines added'), stat(`-${n(s.del)}`, 'lines removed'), stat(`${s.longestStreak} d`, 'longest streak')),
      h('ul', { class: 'gy-months', 'aria-label': 'Commits by month' }, ...s.byMonth.map((c, i) => h('li', { 'aria-label': `${MONTH_NAMES[i]}: ${c} commits` }, h('i', { style: `height:${(c / max) * 80}%` }), MONTH_NAMES[i][0]))),
      h('p', null, `Busiest on ${s.busiestDay}s and in ${s.busiestMonth}. Favourite hour ${String(s.busiestHour).padStart(2, '0')}:00. ${s.weekend} on weekends, ${s.lateNight} between midnight and 5 am.`),
      ...(s.biggest ? [h('p', { class: 'gy-big' }, `Biggest commit: "${s.biggest.subject || 'no message'}", ${n(s.biggest.ins + s.biggest.del)} lines changed. (Not on the receipt.)`)] : []),
      button('Print receipt', () => print(s), '', { 'data-print': '' }));
  }

  function print(s: YearStats) {
    ctx.statement({
      title: `Git year ${s.year}`,
      lines: [
        { label: 'Commits', value: n(s.commits) + (s.merges ? ` (${n(s.merges)} merges)` : '') },
        { label: 'Active days', value: n(s.activeDays) },
        { label: 'Lines added', value: `+${n(s.ins)}` },
        { label: 'Lines removed', value: `-${n(s.del)}` },
        { label: 'Files touched', value: n(s.files) },
        { label: 'Longest streak', value: `${s.longestStreak} ${s.longestStreak === 1 ? 'day' : 'days'}` },
        { label: 'Busiest day', value: s.busiestDay },
        { label: 'Favourite hour', value: `${String(s.busiestHour).padStart(2, '0')}:00` },
        { label: 'Weekend commits', value: n(s.weekend) },
      ],
      total: { label: 'Net lines', value: `${s.ins - s.del >= 0 ? '+' : ''}${n(s.ins - s.del)}` },
      note: s.first ? `From ${s.first} to ${s.last}.` : undefined,
    });
  }

  const drop = dropZone({
    accept: ['.txt', '.log', 'text/plain'], multiple: true, label: 'Drop your git log files',
    hint: 'or click to choose. One per repository is fine. Nothing is uploaded.',
    onFiles: async (files) => { const all = await Promise.all(files.map(async (f) => ({ name: f.name, text: await readText(f) }))); text.value = all.map((a) => a.text).join('\n'); take(all); },
    onReject: (bad) => ctx.error(`${bad[0].name} is not a text file. Save the git log output to a .txt file first.`),
  });
  text.addEventListener('input', debounce(() => { if (text.value.trim()) take([{ name: 'pasted', text: text.value }]); else { out.hidden = true; ctx.error(null); } }, 300));
  if (ctx.initialFiles.length) Promise.all(ctx.initialFiles.map(async (f) => ({ name: f.name, text: await readText(f) }))).then((all) => { text.value = all.map((a) => a.text).join('\n'); take(all); });

  const cmdYear = select(Array.from({ length: 6 }, (_, i) => String(new Date().getFullYear() - i)), String(year), (v) => { cmd.textContent = gitCommand(Number(v)); });
  root.classList.add('gy');
  root.append(h('style', null, CSS), h('div', { class: 'stack' },
    h('div', { class: 'panel stack' },
      h('p', { class: 'label' }, 'Step 1: in a terminal, inside your repository'),
      h('div', { class: 'row' }, field('Year to count', cmdYear)),
      h('div', { class: 'gy-cmd' }, cmd, copyButton(() => cmd.textContent || '', 'Copy')),
      h('p', { class: 'muted', style: 'font-size:13px' }, 'It lists only your own commits (by your git email) and saves them next to the repository.')),
    h('p', { class: 'label' }, 'Step 2: drop the file or paste the output'),
    drop, field('Or paste the log', text), yearField, out));
}

function stat(v: string, label: string) { return h('div', { class: 'stat' }, h('b', null, v), h('span', null, label)); }
