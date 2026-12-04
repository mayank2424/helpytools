import type { ToolContext } from '../../kit/types';
import { h, field, input, range, select, button, checkbox } from '../../kit/dom';
import { stopOnLeave } from '../convert-audio/mic';
import { METERS, schedule, levelOf, tapTempo, clampBpm, tempoName, MIN_BPM, MAX_BPM, type Tick, type SchedState } from './logic';

const CSS = `
.metro { display: flex; flex-direction: column; align-items: center; gap: 16px; padding: 28px 16px; text-align: center; }
.metro__bpm { font: 700 clamp(56px, 14vw, 104px)/1 var(--mono); letter-spacing: -0.04em; }
.metro__name { font: 500 14px/1 var(--mono); color: var(--muted); text-transform: uppercase; letter-spacing: 0.08em; }
.metro__dots { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; min-height: 34px; }
.metro__dot { width: 30px; height: 30px; border-radius: 50%; border: 2px solid var(--rule-strong); background: transparent; }
.metro__dot[data-accent='1'] { border-color: var(--ink); }
.metro__dot[data-on='1'] { background: var(--ink); border-color: var(--ink); }
.metro__dot[data-on='1'][data-accent='1'] { background: var(--amber); border-color: var(--amber); }
.metro__ctl { display: flex; gap: 10px; align-items: center; width: min(100%, 520px); }
.metro__ctl input[type='range'] { flex: 1; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let bpm = 100;
  let meter = METERS.find((m) => m.id === '4/4')!;
  let subs = 1;
  let ac: AudioContext | null = null;
  let timer = 0;
  let raf = 0;
  let state: SchedState = { next: 0, beat: 0, sub: 0 };
  let queue: Tick[] = [];
  let count = 0;
  const taps: number[] = [];
  const bpmEl = h('div', { class: 'metro__bpm', 'aria-hidden': 'true' }, String(bpm));
  const nameEl = h('div', { class: 'metro__name' }, tempoName(bpm));
  const dots = h('div', { class: 'metro__dots', 'aria-hidden': 'true' });
  const bpmIn = input({ type: 'number', min: String(MIN_BPM), max: String(MAX_BPM), step: '1', value: String(bpm), inputmode: 'numeric' });
  const slider = range(MIN_BPM, MAX_BPM, 1, bpm, (v) => setBpm(v));
  slider.setAttribute('aria-label', 'Tempo in BPM');
  const meterSel = select(METERS.map((m) => ({ value: m.id, label: m.label })), meter.id, (v) => { meter = METERS.find((m) => m.id === v)!; state.beat %= meter.beats; paintDots(-1); });
  const subSel = select([{ value: '1', label: 'None' }, { value: '2', label: 'Eighths (2)' }, { value: '3', label: 'Triplets (3)' }, { value: '4', label: 'Sixteenths (4)' }], '1', (v) => { subs = Number(v); state.sub = 0; });
  const accent = checkbox('Accent the first beat', true);
  const vol = range(0, 100, 1, 70, () => undefined);
  vol.setAttribute('aria-label', 'Click volume');
  const startBtn = button('Start', () => (timer ? stop() : start()), '');
  const tapBtn = button('Tap tempo', () => tap(), 'ghost');
  const status = h('p', { class: 'muted', role: 'status', style: 'font-size:14px' }, 'Stopped.');
  const panel = h('div', { class: 'panel metro', 'data-playing': '0', 'data-beats': '0' });

  function setBpm(v: number, fromInput = false) {
    if (!Number.isFinite(v)) return;
    bpm = clampBpm(v);
    bpmEl.textContent = String(bpm); nameEl.textContent = tempoName(bpm);
    slider.value = String(bpm); if (!fromInput) bpmIn.value = String(bpm);
    if (timer) status.textContent = `Playing ${bpm} BPM in ${meter.label}.`;
  }
  bpmIn.addEventListener('input', () => { const v = Number(bpmIn.value); if (v >= MIN_BPM && v <= MAX_BPM) setBpm(v, true); });
  bpmIn.addEventListener('change', () => setBpm(Number(bpmIn.value)));
  function tap() {
    const now = performance.now();
    taps.push(now); if (taps.length > 16) taps.shift();
    const b = tapTempo(taps);
    if (b) setBpm(b);
    tapBtn.textContent = b ? `Tap tempo (${b})` : 'Tap again';
  }
  const paintDots = (on: number) => {
    dots.replaceChildren(...Array.from({ length: meter.beats }, (_, i) => h('span', { class: 'metro__dot', 'data-on': i === on ? '1' : '0', 'data-accent': (i === 0 && accent.input.checked) || (i && meter.accents.includes(i)) ? '1' : '0' })));
  };
  function click(t: Tick) {
    if (!ac) return;
    const lvl = levelOf(meter, t.beat, t.sub, accent.input.checked);
    const o = ac.createOscillator(); const g = ac.createGain();
    o.frequency.value = lvl === 'bar' ? 1760 : lvl === 'group' ? 1320 : lvl === 'beat' ? 1000 : 800;
    const v = (Number(vol.value) / 100) * (lvl === 'sub' ? 0.35 : lvl === 'beat' ? 0.6 : 0.9);
    g.gain.setValueAtTime(0, t.time);
    g.gain.linearRampToValueAtTime(v, t.time + 0.001);
    g.gain.exponentialRampToValueAtTime(0.0001, t.time + 0.04);
    o.connect(g).connect(ac.destination);
    o.start(t.time); o.stop(t.time + 0.05);
  }
  function pump() {
    if (!ac) return;
    for (const t of schedule(state, ac.currentTime + 0.12, bpm, meter.beats, subs)) { click(t); queue.push(t); }
  }
  function frame() {
    raf = requestAnimationFrame(frame);
    if (!ac) return;
    let cur: Tick | null = null;
    while (queue.length && queue[0].time <= ac.currentTime) { cur = queue.shift()!; if (cur.sub === 0) count++; }
    if (cur && cur.sub === 0) { paintDots(cur.beat); panel.dataset.beat = String(cur.beat + 1); panel.dataset.beats = String(count); }
  }
  async function start() {
    ctx.error(null);
    try {
      ac = ac || new AudioContext();
      await ac.resume();
      state = { next: ac.currentTime + 0.06, beat: 0, sub: 0 };
      queue = []; count = 0;
      timer = window.setInterval(pump, 25);
      pump();
      raf = requestAnimationFrame(frame);
      startBtn.textContent = 'Stop'; panel.dataset.playing = '1';
      status.textContent = `Playing ${bpm} BPM in ${meter.label}.`;
    } catch { ctx.error('Audio could not start in this browser.'); }
  }
  function stop() {
    window.clearInterval(timer); timer = 0; cancelAnimationFrame(raf);
    queue = [];
    void ac?.suspend();
    startBtn.textContent = 'Start'; panel.dataset.playing = '0';
    status.textContent = 'Stopped.'; paintDots(-1);
  }
  document.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || t.isContentEditable) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 't' || e.key === 'T') { e.preventDefault(); tap(); }
  });
  accent.input.addEventListener('change', () => paintDots(-1));
  stopOnLeave(() => { stop(); void ac?.close(); });
  panel.append(bpmEl, nameEl, dots,
    h('div', { class: 'metro__ctl' }, button('Slower', () => setBpm(bpm - 1), 'ghost', { 'aria-label': 'One BPM slower' }), slider, button('Faster', () => setBpm(bpm + 1), 'ghost', { 'aria-label': 'One BPM faster' })),
    h('div', { class: 'row', style: 'justify-content:center' }, startBtn, tapBtn), status);
  root.append(h('style', null, CSS), panel,
    h('div', { class: 'panel stack' },
      h('div', { class: 'grid-3' }, field('Tempo (BPM)', bpmIn, `${MIN_BPM} to ${MAX_BPM}. Press T anywhere to tap.`), field('Time signature', meterSel), field('Subdivision', subSel)),
      h('div', { class: 'grid-2' }, accent, h('div', { class: 'field' }, h('p', { class: 'label' }, 'Click volume'), vol))));
  paintDots(-1);
}
