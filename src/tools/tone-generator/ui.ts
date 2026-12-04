import type { ToolContext } from '../../kit/types';
import { h, field, input, range, segmented, button, checkbox, announce } from '../../kit/dom';
import { makeFile } from '../../kit/files';
import { formatBytes } from '../../kit/format';
import { stopOnLeave } from '../convert-audio/mic';
import { sliderToFreq, freqToSlider, MIN_HZ, MAX_HZ, dbToGain, renderTone, type Wave } from './logic';

const CSS = `.tone__freq { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.tone__freq .big-num { color: var(--ink); }
.tone__unit { font: 500 18px/1 var(--mono); color: var(--muted); }
.tone__panel[data-playing='1'] .tone__freq .big-num { color: var(--amber); }`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let wave: Wave = 'sine';
  let freq = 440;
  let ac: AudioContext | null = null;
  let osc: OscillatorNode | null = null;
  let gainNode: GainNode | null = null;
  let sweepTimer = 0;
  const big = h('span', { class: 'big-num', 'aria-hidden': 'true' }, '440');
  const freqIn = input({ type: 'number', min: String(MIN_HZ), max: String(MAX_HZ), step: '0.1', value: '440', inputmode: 'decimal' });
  const slider = range(0, 1000, 0.1, freqToSlider(440), (v) => setFreq(Math.round(sliderToFreq(v) * 10) / 10, false));
  slider.setAttribute('aria-label', 'Frequency, logarithmic scale');
  const vol = input({ type: 'number', min: '-60', max: '-6', step: '1', value: '-20', inputmode: 'numeric' });
  const volSlider = range(-60, -6, 1, -20, (v) => { vol.value = String(v); applyVol(); });
  volSlider.setAttribute('aria-label', 'Volume in dBFS');
  const play = button('Play', () => (osc ? stop() : start()), '');
  const status = h('p', { class: 'muted', role: 'status', style: 'font-size:14px' }, 'Stopped.');
  const panel = h('div', { class: 'panel stack tone__panel', 'data-playing': '0' });
  // Sweep.
  const sweepOn = checkbox('Sweep to another frequency', false, () => { sweepBox.hidden = !sweepOn.input.checked; });
  const sweepTo = input({ type: 'number', min: String(MIN_HZ), max: String(MAX_HZ), step: '1', value: '2000', inputmode: 'decimal' });
  const sweepSec = input({ type: 'number', min: '1', max: '120', step: '1', value: '10', inputmode: 'numeric' });
  const sweepLog = checkbox('Logarithmic (even steps per octave)', true);
  const sweepBox = h('div', { class: 'stack', hidden: true }, h('div', { class: 'grid-2' }, field('Sweep to (Hz)', sweepTo), field('Sweep length (seconds)', sweepSec)), sweepLog);
  // Export.
  const saveSec = input({ type: 'number', min: '1', max: '60', step: '1', value: '5', inputmode: 'numeric' });

  const clampF = (f: number) => Math.min(MAX_HZ, Math.max(MIN_HZ, f));
  function setFreq(f: number, fromInput: boolean) {
    if (!Number.isFinite(f)) return;
    freq = clampF(f);
    big.textContent = freq >= 1000 ? (freq / 1000).toFixed(freq >= 10000 ? 2 : 3).replace(/\.?0+$/, '') + 'k' : String(Math.round(freq * 10) / 10);
    if (!fromInput) freqIn.value = String(freq);
    slider.value = String(freqToSlider(freq));
    if (osc && ac && !sweepTimer) osc.frequency.setTargetAtTime(freq, ac.currentTime, 0.015);
  }
  freqIn.addEventListener('input', () => setFreq(Number(freqIn.value), true));
  freqIn.addEventListener('change', () => { freqIn.value = String(freq); });
  const volGain = () => dbToGain(Math.min(-6, Math.max(-60, Number(vol.value) || -20)));
  function applyVol() { if (gainNode && ac) gainNode.gain.setTargetAtTime(volGain(), ac.currentTime, 0.02); }
  vol.addEventListener('input', () => { volSlider.value = vol.value; applyVol(); });

  function start() {
    ctx.error(null);
    try {
      ac = ac || new AudioContext();
      void ac.resume();
      osc = ac.createOscillator();
      gainNode = ac.createGain();
      osc.type = wave;
      osc.frequency.value = freq;
      gainNode.gain.value = 0;
      osc.connect(gainNode).connect(ac.destination);
      const t = ac.currentTime;
      gainNode.gain.setTargetAtTime(volGain(), t, 0.01);
      osc.start();
      if (sweepOn.input.checked) {
        const f1 = clampF(Number(sweepTo.value) || 2000); const sec = Math.min(120, Math.max(1, Number(sweepSec.value) || 10));
        osc.frequency.setValueAtTime(freq, t);
        if (sweepLog.input.checked) osc.frequency.exponentialRampToValueAtTime(f1, t + sec);
        else osc.frequency.linearRampToValueAtTime(f1, t + sec);
        const t0 = performance.now();
        sweepTimer = window.setInterval(() => {
          if (!osc || !ac) return;
          const el = (performance.now() - t0) / 1000;
          const f = sweepLog.input.checked ? freq * (f1 / freq) ** Math.min(1, el / sec) : freq + (f1 - freq) * Math.min(1, el / sec);
          big.textContent = f >= 1000 ? `${(f / 1000).toFixed(2)}k` : String(Math.round(f));
          if (el >= sec) { window.clearInterval(sweepTimer); sweepTimer = 0; status.textContent = `Sweep finished, holding ${Math.round(f1)} Hz.`; freq = f1; setFreq(f1, false); }
        }, 100);
        status.textContent = `Sweeping from ${freq} Hz to ${f1} Hz over ${sec} s.`;
      } else status.textContent = `Playing a ${wave} tone at ${freq} Hz.`;
      play.textContent = 'Stop';
      panel.dataset.playing = '1';
    } catch {
      ctx.error('Audio could not start in this browser.');
    }
  }
  function stop() {
    if (sweepTimer) { window.clearInterval(sweepTimer); sweepTimer = 0; }
    if (osc && ac && gainNode) {
      const o = osc; const g = gainNode;
      g.gain.cancelScheduledValues(ac.currentTime);
      g.gain.setTargetAtTime(0, ac.currentTime, 0.01);
      setTimeout(() => { try { o.stop(); o.disconnect(); g.disconnect(); } catch { /* already stopped */ } }, 80);
    }
    osc = null; gainNode = null;
    play.textContent = 'Play';
    panel.dataset.playing = '0';
    status.textContent = 'Stopped.';
    setFreq(freq, false);
  }
  stopOnLeave(() => { stop(); void ac?.close(); });

  function save() {
    const sec = Math.min(60, Math.max(1, Math.round(Number(saveSec.value) || 5)));
    const sr = 48000;
    const sweep = sweepOn.input.checked ? clampF(Number(sweepTo.value) || 2000) : undefined;
    const data = renderTone({ wave, freq, seconds: sec, sampleRate: sr, amp: volGain(), sweepTo: sweep, sweepLog: sweepLog.input.checked });
    import('../convert-audio/wav').then(({ encodeWav }) => {
      const name = sweep ? `sweep-${Math.round(freq)}-${Math.round(sweep)}hz-${wave}.wav` : `tone-${freq}hz-${wave}.wav`;
      const file = makeFile(encodeWav([data], sr, 16) as BlobPart, name, 'audio/wav');
      ctx.reset();
      ctx.emitResult({ files: [file], summary: `${sec} s ${wave} ${sweep ? 'sweep' : 'tone'} saved as WAV.` });
      ctx.statement({
        title: 'Tone statement',
        lines: [
          { label: 'Waveform', value: wave },
          { label: 'Frequency', value: sweep ? `${freq} Hz to ${sweep} Hz` : `${freq} Hz` },
          { label: 'Level', value: `${Number(vol.value) || -20} dBFS peak` },
          { label: 'Format', value: 'WAV, 48 kHz, 16-bit' },
          { label: 'Size', value: formatBytes(file.size) },
        ],
        total: { label: 'LENGTH', value: `${sec} s` },
      });
      announce('Tone saved.');
    });
  }

  panel.append(
    h('p', { class: 'notice', style: 'font-size:14px' }, 'Hearing safety: turn your device volume down before you press Play, then raise it slowly. Very high and very low tones can be loud even when they are hard to hear.'),
    h('div', { class: 'tone__freq' }, big, h('span', { class: 'tone__unit' }, 'Hz')),
    slider,
    h('div', { class: 'grid-2' }, field('Frequency (Hz)', freqIn, '20 to 20,000 Hz.'), h('div', { class: 'field' }, h('p', { class: 'label' }, 'Waveform'), segmented('Waveform', [{ value: 'sine', label: 'Sine' }, { value: 'square', label: 'Square' }, { value: 'sawtooth', label: 'Sawtooth' }, { value: 'triangle', label: 'Triangle' }], wave, (v) => { wave = v as Wave; if (osc) osc.type = wave; if (osc) status.textContent = `Playing a ${wave} tone at ${freq} Hz.`; }))),
    h('div', { class: 'grid-2' }, field('Volume (dBFS)', vol, 'Starts at -20 dBFS. The page caps it at -6 dBFS.'), h('div', { class: 'field' }, h('p', { class: 'label' }, 'Volume slider'), volSlider)),
    sweepOn, sweepBox,
    h('div', { class: 'row' }, play, ...[-1, 1].map((d) => button(d < 0 ? 'Octave down' : 'Octave up', () => setFreq(freq * (d < 0 ? 0.5 : 2), false), 'ghost'))),
    status,
  );
  root.append(h('style', null, CSS), panel,
    h('div', { class: 'panel stack' }, h('h2', { style: 'font-size:18px' }, 'Save as a WAV file'), h('div', { class: 'row', style: 'align-items:flex-end' }, field('Length (seconds)', saveSec), button('Save WAV', save, 'ghost'))));
}
