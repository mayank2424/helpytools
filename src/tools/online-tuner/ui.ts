import type { ToolContext } from '../../kit/types';
import { h, field, input, select, button } from '../../kit/dom';
import { openMic, stopOnLeave, type Mic } from '../convert-audio/mic';
import { yin, noteOf, nearestString, median, PRESETS } from './logic';

const CSS = `
.tuner { display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 28px 16px; text-align: center; }
.tuner__note { font: 700 clamp(64px, 16vw, 120px)/1 var(--mono); letter-spacing: -0.04em; color: var(--ink); min-height: 1em; }
.tuner__note sub { font-size: 0.35em; color: var(--muted); vertical-align: baseline; margin-left: 4px; }
.tuner__hz { font: 500 15px/1 var(--mono); color: var(--muted); min-height: 1em; }
.tuner__meter { position: relative; width: min(100%, 520px); height: 54px; border-bottom: 1.5px solid var(--ink); }
.tuner__tick { position: absolute; bottom: 0; width: 1px; height: 12px; background: var(--rule-strong); }
.tuner__tick--mid { height: 28px; width: 2px; background: var(--ink); margin-left: -1px; }
.tuner__lab { position: absolute; bottom: -20px; font: 400 11px/1 var(--mono); color: var(--muted); transform: translateX(-50%); }
.tuner__zone { position: absolute; bottom: 0; height: 100%; background: var(--ok-soft); }
.tuner__needle { position: absolute; bottom: 0; width: 4px; height: 46px; margin-left: -2px; border-radius: 2px; background: var(--amber); transition: left 0.08s linear; }
.tuner__needle[data-in='1'] { background: var(--ok); }
.tuner__state { font: 600 15px/1.2 var(--sans); min-height: 1.2em; margin-top: 16px; }
.tuner__strings { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
.tuner__strings span { font: 600 13px/1 var(--mono); padding: 8px 10px; border: 1px solid var(--rule-strong); border-radius: 6px; }
.tuner__strings span[data-on='1'] { background: var(--ink); color: var(--on-ink); border-color: var(--ink); }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let mic: Mic | null = null;
  let raf = 0;
  let last = 0;
  const recent: number[] = [];
  let lastAnnounced = '';
  const a4 = input({ type: 'number', min: '415', max: '466', step: '0.5', value: '440', inputmode: 'decimal' });
  const preset = select(PRESETS.map((p) => ({ value: p.id, label: p.name })), 'chromatic');
  const noteEl = h('div', { class: 'tuner__note', 'aria-hidden': 'true' }, '·');
  const hzEl = h('div', { class: 'tuner__hz' }, 'Press Start, then play a note');
  const needle = h('div', { class: 'tuner__needle', style: 'left:50%' });
  const ticks = [-50, -25, -10, 0, 10, 25, 50].map((c) => [h('div', { class: `tuner__tick${c === 0 ? ' tuner__tick--mid' : ''}`, style: `left:${50 + c}%` }), h('span', { class: 'tuner__lab', style: `left:${50 + c}%` }, c > 0 ? `+${c}` : String(c))]);
  const meter = h('div', { class: 'tuner__meter', 'aria-hidden': 'true' }, h('div', { class: 'tuner__zone', style: 'left:45%;width:10%' }), ticks, needle);
  const state = h('p', { class: 'tuner__state' });
  const live = h('p', { class: 'sr-only', role: 'status' });
  const strings = h('div', { class: 'tuner__strings', 'aria-label': 'Strings' });
  const startBtn = button('Start', () => (mic ? stop() : start()), '');
  const paintStrings = (on = -1) => {
    const p = PRESETS.find((x) => x.id === preset.value)!;
    strings.replaceChildren(...p.strings.map((s, i) => h('span', { 'data-on': i === on ? '1' : '0' }, s)));
  };
  preset.addEventListener('change', () => paintStrings());

  async function start() {
    ctx.error(null);
    startBtn.disabled = true;
    try {
      mic = await openMic({ raw: true });
      const an = mic.ctx.createAnalyser();
      an.fftSize = 4096;
      mic.source.connect(an);
      const buf = new Float32Array(an.fftSize);
      startBtn.textContent = 'Stop';
      hzEl.textContent = 'Listening';
      const loop = (t: number) => {
        raf = requestAnimationFrame(loop);
        if (t - last < 50 || !mic) return;
        last = t;
        an.getFloatTimeDomainData(buf);
        const p = yin(buf, mic.ctx.sampleRate, { minFreq: 30, maxFreq: 4200 });
        show(p ? p.freq : null);
      };
      raf = requestAnimationFrame(loop);
    } catch (e) {
      ctx.error(e instanceof Error ? e.message : String(e));
      mic = null;
    } finally { startBtn.disabled = false; }
  }
  function stop() {
    cancelAnimationFrame(raf);
    mic?.stop(); mic = null;
    startBtn.textContent = 'Start';
    hzEl.textContent = 'Stopped'; state.textContent = ''; recent.length = 0;
  }
  function show(freq: number | null) {
    const ref = Number(a4.value) >= 415 && Number(a4.value) <= 466 ? Number(a4.value) : 440;
    if (freq === null) { recent.length = 0; return; }
    if (recent.length && Math.abs(Math.log2(freq / recent[recent.length - 1])) > 1 / 12) recent.length = 0;
    recent.push(freq); if (recent.length > 5) recent.shift();
    const f = median(recent);
    const p = PRESETS.find((x) => x.id === preset.value)!;
    const n = noteOf(f, ref);
    const str = nearestString(f, p.strings, ref);
    const cents = str ? str.cents : n.cents;
    const label = str ? str.note : `${n.name}${n.octave}`;
    noteEl.replaceChildren(str ? str.note.replace(/-?\d$/, '') : n.name, h('sub', null, String(str ? str.note.match(/-?\d$/)![0] : n.octave)));
    noteEl.dataset.note = label;
    hzEl.textContent = `${f.toFixed(1)} Hz · target ${(str ? str.target : n.target).toFixed(1)} Hz`;
    const clamped = Math.max(-50, Math.min(50, cents));
    needle.style.left = `${50 + clamped}%`;
    const inTune = Math.abs(cents) < 5;
    needle.dataset.in = inTune ? '1' : '0';
    state.textContent = Math.abs(cents) > 50 ? (cents > 0 ? 'Far too sharp' : 'Far too flat') : inTune ? `In tune (${cents >= 0 ? '+' : ''}${cents.toFixed(0)} cents)` : `${Math.abs(cents).toFixed(0)} cents ${cents > 0 ? 'sharp, tune down' : 'flat, tune up'}`;
    state.style.color = inTune ? 'var(--ok)' : 'var(--ink)';
    paintStrings(str ? str.index : -1);
    const say = `${label}, ${inTune ? 'in tune' : cents > 0 ? 'sharp' : 'flat'}`;
    if (say !== lastAnnounced) { lastAnnounced = say; live.textContent = say; }
  }
  stopOnLeave(stop);
  root.append(h('style', null, CSS),
    h('div', { class: 'panel tuner' }, noteEl, hzEl, meter, state, strings, h('div', { class: 'row', style: 'justify-content:center' }, startBtn), live),
    h('div', { class: 'grid-2' }, field('Instrument', preset), field('Reference A4 (Hz)', a4, 'Standard is 440 Hz. Some orchestras use 442 Hz.')));
  paintStrings();
}
