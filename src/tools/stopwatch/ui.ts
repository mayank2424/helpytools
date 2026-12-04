import type { ToolContext } from '../../kit/types';
import { h, button, announce } from '../../kit/dom';
import { downloadFile } from '../../kit/download';
import { formatElapsed, elapsed, lapRows, extremes, lapsCsv, averageLap } from './logic';

const css = `
.ev-sw__face { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 28px 16px 24px; text-align: center; }
.ev-sw__time { font-variant-numeric: tabular-nums; font-size: clamp(48px, 14vw, 112px); color: var(--ink); }
.ev-sw__face[data-state='running'] .ev-sw__time { color: var(--amber); }
.ev-sw__lap { font: 500 16px/1.2 var(--mono); color: var(--muted); font-variant-numeric: tabular-nums; }
.ev-sw__keys { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 18px; font-size: 13px; color: var(--muted); }
.ev-sw__table td, .ev-sw__table th { font-variant-numeric: tabular-nums; }
.ev-sw__table td:not(:first-child), .ev-sw__table th:not(:first-child) { text-align: right; font-family: var(--mono); }
.ev-sw__tag { display: inline-block; margin-left: 8px; padding: 2px 6px; border-radius: 4px; font: 500 11px/1.2 var(--mono); text-transform: uppercase; letter-spacing: 0.05em; }
.ev-sw__tag--fast { background: var(--ok-soft); color: var(--ok); }
.ev-sw__tag--slow { background: var(--err-soft); color: var(--err); }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const originalTitle = document.title;
  let banked = 0;
  let startedAt: number | null = null;
  let splits: number[] = [];
  let raf = 0;
  let lastTitle = '';

  const now = () => performance.now();
  const total = () => elapsed(banked, startedAt, now());

  const time = h('div', { class: 'big-num ev-sw__time', role: 'timer', 'aria-label': 'Elapsed time', 'data-stopwatch-display': '' }, formatElapsed(0));
  const lapNow = h('p', { class: 'ev-sw__lap' }, 'Lap 1 · 00:00.00');
  const face = h('div', { class: 'panel ev-sw__face', 'data-state': 'idle' }, time, lapNow,
    h('p', { class: 'ev-sw__keys' }, h('span', null, h('kbd', null, 'Space'), ' start or stop'), h('span', null, h('kbd', null, 'L'), ' lap')));

  const toggleBtn = button('Start', () => toggle(), '');
  const lapBtn = button('Lap', () => lap(), 'ghost', { disabled: true });
  const resetBtn = button('Reset', () => reset(), 'ghost', { disabled: true });
  const csvBtn = button('Export laps as CSV', () => exportCsv(), 'ghost', { disabled: true });

  const stats = h('div', { class: 'stat-row', 'aria-label': 'Lap summary' });
  const tbody = h('tbody');
  const table = h('div', { class: 'table-wrap' }, h('table', { class: 'table ev-sw__table' },
    h('caption', { class: 'sr-only' }, 'Laps, newest first'),
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Lap'), h('th', { scope: 'col' }, 'Lap time'), h('th', { scope: 'col' }, 'Split time'))),
    tbody));
  const lapsPanel = h('div', { class: 'panel stack', hidden: true }, h('h2', { class: 'label' }, 'Laps'), stats, table);

  function paint() {
    const t = total();
    time.textContent = formatElapsed(t);
    lapNow.textContent = `Lap ${splits.length + 1} · ${formatElapsed(t - (splits.length ? splits[splits.length - 1] : 0))}`;
    if (startedAt !== null) {
      const title = `${formatElapsed(t).replace(/\.\d\d$/, '')} · Stopwatch`;
      if (title !== lastTitle) { document.title = title; lastTitle = title; }
    }
  }

  function loop() { paint(); raf = requestAnimationFrame(loop); }

  function setButtons() {
    const running = startedAt !== null;
    face.dataset.state = running ? 'running' : 'idle';
    toggleBtn.textContent = running ? 'Stop' : total() > 0 ? 'Resume' : 'Start';
    lapBtn.disabled = !running;
    resetBtn.disabled = running || (total() === 0 && !splits.length);
    csvBtn.disabled = !splits.length;
  }

  function toggle() {
    if (startedAt === null) {
      startedAt = now();
      announce('Started.');
      cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    } else {
      banked = total(); startedAt = null;
      cancelAnimationFrame(raf);
      paint();
      announce(`Stopped at ${formatElapsed(banked)}.`);
    }
    setButtons();
  }

  function lap() {
    if (startedAt === null) return;
    const t = total();
    splits.push(t);
    const rows = lapRows(splits);
    announce(`Lap ${rows.length}: ${formatElapsed(rows[rows.length - 1].lap)}.`);
    renderLaps();
    setButtons();
  }

  function reset() {
    if (startedAt !== null) return;
    banked = 0; splits = [];
    document.title = originalTitle; lastTitle = '';
    paint(); renderLaps(); setButtons();
    announce('Reset.');
  }

  function renderLaps() {
    const rows = lapRows(splits);
    lapsPanel.hidden = !rows.length;
    const ex = extremes(rows);
    const stat = (label: string, value: string) => h('div', { class: 'stat' }, h('b', null, value), h('span', null, label));
    stats.replaceChildren(
      stat('Laps', String(rows.length)),
      stat('Fastest', ex ? formatElapsed(rows[ex.fastest].lap) : rows[0] ? formatElapsed(rows[0].lap) : 'none'),
      stat('Slowest', ex ? formatElapsed(rows[ex.slowest].lap) : rows[0] ? formatElapsed(rows[0].lap) : 'none'),
      stat('Average', formatElapsed(averageLap(rows))),
    );
    tbody.replaceChildren(...rows.slice().reverse().map((r) => {
      const i = r.n - 1;
      const tag = ex && ex.fastest !== ex.slowest && i === ex.fastest ? h('span', { class: 'ev-sw__tag ev-sw__tag--fast' }, 'Fastest')
        : ex && ex.fastest !== ex.slowest && i === ex.slowest ? h('span', { class: 'ev-sw__tag ev-sw__tag--slow' }, 'Slowest') : null;
      return h('tr', null, h('td', null, `Lap ${r.n}`, tag), h('td', null, formatElapsed(r.lap)), h('td', null, formatElapsed(r.split)));
    }));
  }

  function exportCsv() {
    if (!splits.length) return;
    downloadFile(new File([lapsCsv(lapRows(splits))], 'stopwatch-laps.csv', { type: 'text/csv' }));
    announce('Laps exported as CSV.');
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.closest('input, textarea, select, button, a, summary, [contenteditable], dialog'))) return;
    if (e.key === ' ' || e.code === 'Space') { e.preventDefault(); toggle(); }
    else if (e.key === 'l' || e.key === 'L') { if (startedAt !== null) { e.preventDefault(); lap(); } }
  };
  document.addEventListener('keydown', onKey);

  root.append(h('style', null, css), face, h('div', { class: 'row' }, toggleBtn, lapBtn, resetBtn, csvBtn), lapsPanel);
  paint(); setButtons();
  void ctx;

  return () => { cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); document.title = originalTitle; };
}
