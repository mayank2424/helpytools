import type { ToolContext } from '../../kit/types';
import { h, field, button, input, checkbox, announce } from '../../kit/dom';
import { formatCountdown, remainingMs, durationFromParts, partsFromMs, describeLength } from './logic';
import { createChime } from './chime';

const KEY = 'helpytools:everyday:timer';
const PRESETS = [1, 3, 5, 10, 15, 25, 30, 45, 60];

const css = `
.ev-tm__face { display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 28px 16px 24px; text-align: center; }
.ev-tm__time { font-variant-numeric: tabular-nums; font-size: clamp(56px, 16vw, 120px); color: var(--ink); }
.ev-tm__face[data-state='running'] .ev-tm__time { color: var(--amber); }
.ev-tm__face[data-state='done'] .ev-tm__time { color: var(--amber); }
.ev-tm__status { font: 500 13px/1 var(--mono); text-transform: uppercase; letter-spacing: 0.1em; color: var(--muted); }
.ev-tm__face[data-state='done'] .ev-tm__status { color: var(--amber-text); }
.ev-tm__bar { width: min(100%, 520px); height: 6px; background: var(--paper-2); border: 1px solid var(--rule); border-radius: 999px; overflow: hidden; }
.ev-tm__bar span { display: block; height: 100%; background: var(--amber); width: 100%; }
.ev-tm__presets { display: flex; flex-wrap: wrap; gap: 8px; }
.ev-tm__presets .chip { min-height: 44px; font-family: var(--mono); }
.ev-tm__presets .chip[aria-pressed='true'] { background: var(--ink); color: var(--on-ink); border-color: var(--ink); }
.ev-tm__fields { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; max-width: 420px; }
.ev-tm__fields .input { font-family: var(--mono); text-align: center; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const originalTitle = document.title;
  const chime = createChime();
  let saved = 5 * 60_000;
  try { const v = Number(localStorage.getItem(KEY)); if (v > 0 && v <= 100 * 3600_000) saved = v; } catch { /* ignore */ }

  let duration = saved;
  let endAt = 0;
  let pausedLeft = duration;
  let state: 'idle' | 'running' | 'paused' | 'done' = 'idle';
  let tick: ReturnType<typeof setInterval> | undefined;
  let endTimer: ReturnType<typeof setTimeout> | undefined;

  const time = h('div', { class: 'big-num ev-tm__time', role: 'timer', 'aria-label': 'Time left', 'data-timer-display': '' }, formatCountdown(duration));
  const status = h('p', { class: 'ev-tm__status', 'data-timer-status': '' }, 'Ready');
  const barFill = h('span');
  const bar = h('div', { class: 'ev-tm__bar', 'aria-hidden': 'true' }, barFill);
  const face = h('div', { class: 'panel ev-tm__face', 'data-state': 'idle' }, status, time, bar);

  const p0 = partsFromMs(duration);
  const hIn = input({ type: 'number', min: '0', max: '100', inputmode: 'numeric', value: String(p0.h) });
  const mIn = input({ type: 'number', min: '0', max: '59', inputmode: 'numeric', value: String(p0.m) });
  const sIn = input({ type: 'number', min: '0', max: '59', inputmode: 'numeric', value: String(p0.s) });
  const sound = checkbox('Sound at zero', true);

  const startBtn = button('Start', () => start(), '');
  const pauseBtn = button('Pause', () => (state === 'running' ? pause() : resume()), 'ghost', { disabled: true });
  const resetBtn = button('Reset', () => reset(), 'ghost');
  const addBtn = button('+1 min', () => addMinute(), 'ghost', { disabled: true });

  const presetBtns = PRESETS.map((m) => h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', onclick: () => {
    if (state === 'running' || state === 'paused') reset();
    setDuration(m * 60_000);
    start();
  } }, `${m} min`));

  const setDuration = (ms: number) => {
    duration = ms; pausedLeft = ms;
    const p = partsFromMs(ms);
    hIn.value = String(p.h); mIn.value = String(p.m); sIn.value = String(p.s);
    try { localStorage.setItem(KEY, String(ms)); } catch { /* ignore */ }
    paint(ms);
  };

  const readFields = () => {
    const r = durationFromParts(hIn.value, mIn.value, sIn.value);
    if ('error' in r) { ctx.error(r.error); return null; }
    ctx.error(null);
    return r.ms;
  };
  [hIn, mIn, sIn].forEach((el) => el.addEventListener('input', () => {
    if (state !== 'idle' && state !== 'done') return;
    const r = durationFromParts(hIn.value, mIn.value, sIn.value);
    if ('ms' in r) { duration = r.ms; pausedLeft = r.ms; ctx.error(null); setState('idle'); paint(r.ms); try { localStorage.setItem(KEY, String(r.ms)); } catch { /* ignore */ } }
  }));

  function paint(left: number) {
    const txt = formatCountdown(left);
    if (time.textContent !== txt) time.textContent = txt;
    barFill.style.width = `${duration ? Math.max(0, Math.min(1, left / duration)) * 100 : 0}%`;
    presetBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(PRESETS[i] * 60_000 === duration)));
    if (state === 'running') document.title = `${txt} left · Timer`;
    else if (state === 'paused') document.title = `${txt} paused · Timer`;
  }

  function setState(s: typeof state) {
    state = s;
    face.dataset.state = s;
    status.textContent = s === 'running' ? 'Running' : s === 'paused' ? 'Paused' : s === 'done' ? 'Time is up' : 'Ready';
    startBtn.disabled = s === 'running' || s === 'paused';
    pauseBtn.disabled = !(s === 'running' || s === 'paused');
    pauseBtn.textContent = s === 'paused' ? 'Resume' : 'Pause';
    addBtn.disabled = !(s === 'running' || s === 'paused');
    [hIn, mIn, sIn].forEach((el) => (el.disabled = s === 'running' || s === 'paused'));
  }

  function run() {
    clearInterval(tick); clearTimeout(endTimer);
    tick = setInterval(update, 200);
    endTimer = setTimeout(update, Math.max(0, endAt - Date.now()) + 5);
    update();
  }

  function update() {
    if (state !== 'running') return;
    const left = remainingMs(endAt, Date.now());
    paint(left);
    if (left <= 0) finish();
  }

  function start() {
    const ms = state === 'done' ? duration : readFields();
    if (!ms) return;
    if (ms !== duration) setDuration(ms);
    chime.prime();
    endAt = Date.now() + ms;
    setState('running');
    announce(`Timer started for ${describeLength(ms)}.`);
    run();
  }

  function pause() {
    pausedLeft = remainingMs(endAt, Date.now());
    clearInterval(tick); clearTimeout(endTimer);
    setState('paused');
    paint(pausedLeft);
    announce(`Paused with ${formatCountdown(pausedLeft)} left.`);
  }

  function resume() {
    chime.prime();
    endAt = Date.now() + pausedLeft;
    setState('running');
    announce('Resumed.');
    run();
  }

  function addMinute() {
    if (state === 'running') endAt += 60_000;
    else pausedLeft += 60_000;
    duration += 60_000;
    paint(state === 'running' ? remainingMs(endAt, Date.now()) : pausedLeft);
  }

  function finish() {
    clearInterval(tick); clearTimeout(endTimer);
    setState('done');
    paint(0);
    document.title = `Time is up · Timer`;
    if (sound.input.checked) chime.play(3);
    announce('Time is up.');
  }

  function reset() {
    clearInterval(tick); clearTimeout(endTimer);
    setState('idle');
    pausedLeft = duration;
    document.title = originalTitle;
    paint(duration);
  }

  root.append(
    h('style', null, css),
    face,
    h('div', { class: 'row' }, startBtn, pauseBtn, addBtn, resetBtn),
    h('div', { class: 'panel stack' },
      h('h2', { class: 'label' }, 'Presets'),
      h('div', { class: 'ev-tm__presets', role: 'group', 'aria-label': 'Presets, start straight away' }, presetBtns),
      h('h2', { class: 'label', style: 'margin-top:8px' }, 'Custom time'),
      h('div', { class: 'ev-tm__fields' }, field('Hours', hIn), field('Minutes', mIn), field('Seconds', sIn)),
      sound,
    ),
  );
  paint(duration);

  return () => { clearInterval(tick); clearTimeout(endTimer); document.title = originalTitle; chime.close(); };
}
