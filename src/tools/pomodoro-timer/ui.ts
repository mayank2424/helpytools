import type { ToolContext } from '../../kit/types';
import { h, field, button, input, checkbox, announce } from '../../kit/dom';
import { formatCountdown, remainingMs } from '../timer/logic';
import { createChime } from '../timer/chime';
import { DEFAULTS, LABELS, phaseAt, schedule, validate, type Phase, type PomoSettings } from './logic';

const KEY = 'helpytools:everyday:pomodoro-timer';

const css = `
.ev-po__face { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 28px 16px 24px; text-align: center; }
.ev-po__phase { font: 600 15px/1 var(--mono); text-transform: uppercase; letter-spacing: 0.12em; padding: 8px 12px; border-radius: 999px; background: var(--paper-2); color: var(--ink); }
.ev-po__face[data-kind='work'] .ev-po__phase { background: var(--amber-soft); color: var(--amber-text); }
.ev-po__face[data-kind='short'] .ev-po__phase, .ev-po__face[data-kind='long'] .ev-po__phase { background: var(--ok-soft); color: var(--ok); }
.ev-po__time { font-variant-numeric: tabular-nums; font-size: clamp(56px, 16vw, 120px); color: var(--ink); }
.ev-po__face[data-running='true'] .ev-po__time { color: var(--amber); }
.ev-po__set { font: 400 14px/1.2 var(--mono); color: var(--muted); }
.ev-po__dots { display: flex; gap: 8px; }
.ev-po__dots span { width: 12px; height: 12px; border-radius: 50%; border: 1.5px solid var(--ink); }
.ev-po__dots span.is-done { background: var(--ink); }
.ev-po__bar { width: min(100%, 520px); height: 6px; background: var(--paper-2); border: 1px solid var(--rule); border-radius: 999px; overflow: hidden; }
.ev-po__bar span { display: block; height: 100%; background: var(--amber); width: 100%; }
.ev-po__next { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; font-size: 14.5px; }
.ev-po__next li { display: flex; justify-content: space-between; gap: 12px; padding: 6px 0; border-bottom: 1px solid var(--rule); }
.ev-po__next li span:last-child { font-family: var(--mono); color: var(--muted); }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const originalTitle = document.title;
  const chime = createChime();
  let settings: PomoSettings = { ...DEFAULTS };
  let auto = true, soundOn = true, notifyWanted = false;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && typeof raw === 'object') {
      const s = { work: Number(raw.work), short: Number(raw.short), long: Number(raw.long), every: Number(raw.every) };
      if (!validate(s)) settings = s;
      if (typeof raw.auto === 'boolean') auto = raw.auto;
      if (typeof raw.sound === 'boolean') soundOn = raw.sound;
      if (raw.notify === true) notifyWanted = true;
    }
  } catch { /* ignore */ }
  const hasNotification = typeof window !== 'undefined' && 'Notification' in window;
  let notifyOn = notifyWanted && hasNotification && Notification.permission === 'granted';

  let index = 0;
  let phase: Phase = phaseAt(0, settings);
  let endAt = 0;
  let left = phase.ms;
  let running = false;
  let started = false;
  let doneFocus = 0;
  let tick: ReturnType<typeof setInterval> | undefined;
  let endTimer: ReturnType<typeof setTimeout> | undefined;

  const phaseEl = h('p', { class: 'ev-po__phase', 'data-pomo-phase': '' }, LABELS.work);
  const time = h('div', { class: 'big-num ev-po__time', role: 'timer', 'aria-label': 'Time left in this phase', 'data-pomo-display': '' }, formatCountdown(left));
  const setEl = h('p', { class: 'ev-po__set' });
  const dots = h('div', { class: 'ev-po__dots', 'aria-hidden': 'true' });
  const barFill = h('span');
  const face = h('div', { class: 'panel ev-po__face', 'data-kind': 'work', 'data-running': 'false' }, phaseEl, time, setEl, dots,
    h('div', { class: 'ev-po__bar', 'aria-hidden': 'true' }, barFill));

  const startBtn = button('Start', () => (running ? pause() : start()), '');
  const skipBtn = button('Skip to next', () => advance(), 'ghost');
  const resetBtn = button('Reset', () => reset(), 'ghost');

  const num = (v: number, max: number) => input({ type: 'number', min: '1', max: String(max), step: '1', inputmode: 'numeric', value: String(v) });
  const workIn = num(settings.work, 180), shortIn = num(settings.short, 60), longIn = num(settings.long, 120), everyIn = num(settings.every, 12);
  const autoBox = checkbox('Start the next phase automatically', auto, (v) => { auto = v; save(); });
  const soundBox = checkbox('Chime when a phase ends', soundOn, (v) => { soundOn = v; save(); });
  const notifyStatus = h('p', { class: 'muted', style: 'font-size:14px', role: 'status' });
  const notifyBtn = button(notifyOn ? 'Notifications on' : 'Notify me', () => askNotify(), 'ghost', { class: 'btn--sm', 'aria-pressed': String(notifyOn) });
  const nextList = h('ol', { class: 'ev-po__next', 'aria-label': 'Up next' });
  const doneStat = h('b', null, '0');
  const minutesStat = h('b', null, '0');

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ ...settings, auto, sound: soundOn, notify: notifyOn })); } catch { /* ignore */ }
  }

  function readSettings(): boolean {
    const s = { work: Number(workIn.value), short: Number(shortIn.value), long: Number(longIn.value), every: Number(everyIn.value) };
    const err = validate(s);
    if (err) { ctx.error(err); return false; }
    ctx.error(null);
    settings = s; save();
    return true;
  }
  [workIn, shortIn, longIn, everyIn].forEach((el) => el.addEventListener('input', () => {
    if (!readSettings()) return;
    phase = phaseAt(index, settings);
    if (!started) left = phase.ms;
    paint();
  }));

  function paint() {
    const ms = running ? remainingMs(endAt, Date.now()) : left;
    const txt = formatCountdown(ms);
    if (time.textContent !== txt) time.textContent = txt;
    phaseEl.textContent = LABELS[phase.kind];
    face.dataset.kind = phase.kind;
    face.dataset.running = String(running);
    setEl.textContent = phase.kind === 'work' ? `Session ${phase.inSet} of ${settings.every}` : `After session ${phase.inSet} of ${settings.every}`;
    const doneInSet = phase.kind === 'work' ? phase.inSet - 1 : phase.inSet;
    if (dots.childElementCount !== settings.every) dots.replaceChildren(...Array.from({ length: settings.every }, () => h('span')));
    Array.from(dots.children).forEach((d, i) => d.classList.toggle('is-done', i < doneInSet));
    barFill.style.width = `${phase.ms ? Math.max(0, Math.min(1, ms / phase.ms)) * 100 : 0}%`;
    startBtn.textContent = running ? 'Pause' : started ? 'Resume' : 'Start';
    if (running) document.title = `${txt} ${LABELS[phase.kind]} · Pomodoro`;
    else if (started) document.title = `${txt} paused · Pomodoro`;
    nextList.replaceChildren(...schedule(settings, 4, index + 1).map((p) => h('li', null, h('span', null, LABELS[p.kind]), h('span', null, `${p.ms / 60000} min`))));
    doneStat.textContent = String(doneFocus);
    minutesStat.textContent = String(doneFocus * settings.work);
    [workIn, shortIn, longIn, everyIn].forEach((el) => (el.disabled = started));
  }

  function run() {
    clearInterval(tick); clearTimeout(endTimer);
    tick = setInterval(update, 250);
    endTimer = setTimeout(update, Math.max(0, endAt - Date.now()) + 5);
    paint();
  }

  function update() {
    if (!running) return;
    const now = Date.now();
    if (now < endAt) { paint(); return; }
    // One or more phases ended (a background tab may have slept through several).
    let ended = phase;
    while (running && now >= endAt) {
      ended = phase;
      if (phase.kind === 'work') doneFocus++;
      index++;
      phase = phaseAt(index, settings);
      if (auto) endAt += phase.ms;
      else { running = false; started = false; left = phase.ms; }
    }
    phaseEnded(ended);
    if (running) run(); else { clearInterval(tick); clearTimeout(endTimer); document.title = `${LABELS[ended.kind]} done · Pomodoro`; paint(); }
  }

  function phaseEnded(ended: Phase) {
    const msg = ended.kind === 'work'
      ? `Focus session done. ${phase.kind === 'long' ? 'Time for a long break.' : 'Time for a short break.'}`
      : 'Break over. Time to focus.';
    if (soundOn) chime.play(2);
    announce(msg);
    if (notifyOn && hasNotification && Notification.permission === 'granted') {
      try { new Notification(`${LABELS[ended.kind]} done`, { body: msg, tag: 'helpytools-pomodoro' }); } catch { /* some mobile browsers only allow notifications from a service worker */ }
    }
  }

  function start() {
    if (!started && !readSettings()) return;
    chime.prime();
    if (!started) { phase = phaseAt(index, settings); left = phase.ms; }
    endAt = Date.now() + left;
    running = true; started = true;
    announce(`${LABELS[phase.kind]} started, ${Math.round(left / 60000)} min.`);
    run();
  }

  function pause() {
    left = remainingMs(endAt, Date.now());
    running = false;
    clearInterval(tick); clearTimeout(endTimer);
    announce(`Paused with ${formatCountdown(left)} left.`);
    paint();
  }

  /** Skip the current phase. A skipped focus session does not count as done. */
  function advance() {
    index++;
    phase = phaseAt(index, settings);
    left = phase.ms;
    if (running) { endAt = Date.now() + left; run(); }
    else { started = false; paint(); }
    announce(`Skipped to ${LABELS[phase.kind].toLowerCase()}.`);
  }

  function reset() {
    clearInterval(tick); clearTimeout(endTimer);
    running = false; started = false; index = 0; doneFocus = 0;
    phase = phaseAt(0, settings); left = phase.ms;
    document.title = originalTitle;
    paint();
    announce('Reset.');
  }

  async function askNotify() {
    if (notifyOn) {
      notifyOn = false; save();
      notifyBtn.textContent = 'Notify me'; notifyBtn.setAttribute('aria-pressed', 'false');
      notifyStatus.textContent = 'Notifications off. The chime and tab title still tell you.';
      return;
    }
    if (!hasNotification) { notifyStatus.textContent = 'This browser does not offer notifications. The chime and the tab title still tell you when a phase ends.'; return; }
    if (Notification.permission === 'denied') { notifyStatus.textContent = 'Notifications are blocked for this site. You can allow them in your browser’s site settings.'; return; }
    let perm: NotificationPermission = Notification.permission;
    try { if (perm !== 'granted') perm = await Notification.requestPermission(); } catch { perm = 'denied'; }
    if (perm === 'granted') {
      notifyOn = true; save();
      notifyBtn.textContent = 'Notifications on'; notifyBtn.setAttribute('aria-pressed', 'true');
      notifyStatus.textContent = 'You will get a notification when each phase ends.';
    } else {
      notifyStatus.textContent = 'Notifications were not allowed. The chime and tab title still tell you when a phase ends.';
    }
  }

  const stat = (b: HTMLElement, label: string) => h('div', { class: 'stat' }, b, h('span', null, label));
  root.append(
    h('style', null, css),
    face,
    h('div', { class: 'row' }, startBtn, skipBtn, resetBtn),
    h('div', { class: 'split' },
      h('div', { class: 'panel stack' },
        h('h2', { class: 'label' }, 'Lengths in minutes'),
        h('div', { class: 'grid-2' }, field('Focus', workIn), field('Short break', shortIn), field('Long break', longIn), field('Sessions before a long break', everyIn)),
        autoBox, soundBox,
        h('div', { class: 'row' }, notifyBtn), notifyStatus,
      ),
      h('div', { class: 'panel stack' },
        h('h2', { class: 'label' }, 'Up next'), nextList,
        h('div', { class: 'stat-row' }, stat(doneStat, 'Focus sessions done'), stat(minutesStat, 'Focus minutes')),
      ),
    ),
  );
  paint();

  return () => { clearInterval(tick); clearTimeout(endTimer); document.title = originalTitle; chime.close(); };
}
