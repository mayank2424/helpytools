import type { ToolContext } from '../../kit/types';
import { h, field, range, segmented, button, select, announce } from '../../kit/dom';
import { makeFile } from '../../kit/files';
import { formatBytes } from '../../kit/format';
import { stopOnLeave } from '../convert-audio/mic';
import workletUrl from './noise-worklet.js?url';
import { countdown, renderNoise, type NoiseColor } from './logic';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let color: NoiseColor = 'pink';
  let ac: AudioContext | null = null;
  let node: AudioWorkletNode | null = null;
  let gain: GainNode | null = null;
  let endsAt = 0;
  let tick = 0;
  const vol = range(0, 100, 1, 40, () => applyVol());
  vol.id = 'noise-vol';
  const volOut = h('output', { for: 'noise-vol', class: 'mono' }, '40%');
  const timer = select([{ value: '0', label: 'No timer' }, ...[5, 15, 30, 45, 60, 90, 120].map((m) => ({ value: String(m), label: m < 60 ? `${m} minutes` : m === 60 ? '1 hour' : `${m / 60} hours` }))], '0');
  const play = button('Play', () => (node ? stop() : start()), '');
  const status = h('p', { class: 'muted', role: 'status', style: 'font-size:14px' }, 'Stopped.');
  const clock = h('p', { class: 'big-num', 'aria-hidden': 'true', style: 'color:var(--ink)' }, '·');
  const panel = h('div', { class: 'panel stack', 'data-playing': '0' });
  // Perceived loudness: map the slider to -60..0 dB, then scale for the colour (pink and brown carry less peak).
  const level = () => { const v = Number(vol.value); return v <= 0 ? 0 : 0.5 * 10 ** ((-50 * (1 - v / 100)) / 20); };
  function applyVol() { volOut.textContent = `${vol.value}%`; if (gain && ac) gain.gain.setTargetAtTime(level(), ac.currentTime, 0.05); }
  async function start() {
    ctx.error(null);
    try {
      ac = ac || new AudioContext();
      await ac.resume();
      if (!ac.audioWorklet) throw new Error('worklet');
      await ac.audioWorklet.addModule(workletUrl);
      node = new AudioWorkletNode(ac, 'helpytools-noise', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
      node.port.postMessage({ color });
      gain = ac.createGain();
      gain.gain.value = 0;
      node.connect(gain).connect(ac.destination);
      gain.gain.setTargetAtTime(level(), ac.currentTime, 0.15);
      const mins = Number(timer.value);
      endsAt = mins ? Date.now() + mins * 60000 : 0;
      tick = window.setInterval(update, 500);
      update();
      play.textContent = 'Stop'; panel.dataset.playing = '1';
      status.textContent = `Playing ${color} noise${mins ? `, stopping in ${timer.selectedOptions[0].textContent}` : ''}.`;
    } catch {
      ctx.error('This browser cannot generate audio in the background (it lacks AudioWorklet). Try a recent Chrome, Edge, Firefox or Safari.');
      node = null;
    }
  }
  function update() {
    if (!endsAt) { clock.textContent = '∞'; return; }
    const left = endsAt - Date.now();
    clock.textContent = countdown(left);
    if (left <= 4000 && gain && ac && left > 0) gain.gain.setTargetAtTime(0, ac.currentTime, 1);
    if (left <= 0) { stop(); status.textContent = 'Timer finished. Stopped.'; announce('Timer finished. Noise stopped.'); }
  }
  function stop() {
    window.clearInterval(tick);
    if (node && gain && ac) {
      const n = node; const g = gain;
      g.gain.setTargetAtTime(0, ac.currentTime, 0.05);
      setTimeout(() => { n.disconnect(); g.disconnect(); }, 300);
    }
    node = null; gain = null; endsAt = 0;
    play.textContent = 'Play'; panel.dataset.playing = '0'; clock.textContent = '·';
    status.textContent = 'Stopped.';
  }
  timer.addEventListener('change', () => {
    if (!node) return;
    const mins = Number(timer.value);
    endsAt = mins ? Date.now() + mins * 60000 : 0;
    if (gain && ac) gain.gain.setTargetAtTime(level(), ac.currentTime, 0.1);
    update();
  });
  stopOnLeave(() => { stop(); void ac?.close(); });
  function save() {
    const sr = 48000; const sec = 30;
    const l = level() || 0.1;
    const chans = [renderNoise(color, sr * sec), renderNoise(color, sr * sec)].map((c) => { for (let i = 0; i < c.length; i++) c[i] *= l; return c; });
    import('../convert-audio/wav').then(({ encodeWav }) => {
      const file = makeFile(encodeWav(chans, sr, 16) as BlobPart, `${color}-noise-30s.wav`, 'audio/wav');
      ctx.reset();
      ctx.emitResult({ files: [file], summary: `30 seconds of ${color} noise saved as WAV.` });
      ctx.statement({ title: 'Noise statement', lines: [{ label: 'Colour', value: color }, { label: 'Format', value: 'WAV, 48 kHz, stereo' }, { label: 'Size', value: formatBytes(file.size) }], total: { label: 'LENGTH', value: '30 s' } });
    });
  }
  panel.append(
    h('div', { class: 'field' }, h('p', { class: 'label' }, 'Colour'), segmented('Colour', [{ value: 'white', label: 'White' }, { value: 'pink', label: 'Pink' }, { value: 'brown', label: 'Brown' }], color, (v) => {
      color = v as NoiseColor; node?.port.postMessage({ color }); if (node) status.textContent = `Playing ${color} noise.`;
    })),
    h('div', { class: 'grid-2' }, h('div', { class: 'field' }, h('label', { for: 'noise-vol' }, 'Volume'), h('div', { class: 'row', style: 'flex-wrap:nowrap' }, vol, volOut)), field('Sleep timer', timer)),
    clock,
    h('div', { class: 'row' }, play, button('Save 30 seconds as WAV', save, 'ghost')),
    status);
  root.append(panel);
}
