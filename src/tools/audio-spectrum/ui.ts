import type { ToolContext } from '../../kit/types';
import { h, dropZone, button, select, field, segmented } from '../../kit/dom';
import { openMic, stopOnLeave, type Mic } from '../convert-audio/mic';
import { AUDIO_ACCEPT } from '../convert-audio/logic';
import { noteOf } from '../online-tuner/logic';
import { peakFrequency, logX, logF, fmtHz } from './logic';

const CSS = `
.spec__canvas { width: 100%; height: 220px; display: block; border: 1px solid var(--rule); border-radius: 8px; background: var(--card); max-width: none; }
.spec__gram { height: 180px; }
@media (max-width: 560px) { .spec__canvas { height: 170px; } .spec__gram { height: 140px; } }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let fileCtx: AudioContext | null = null;
  let fileAn: AnalyserNode | null = null;
  // The context and analyser being drawn (file or microphone).
  let ac: AudioContext | null = null;
  let an: AnalyserNode | null = null;
  let mic: Mic | null = null;
  let mediaSrc: MediaElementAudioSourceNode | null = null;
  let raf = 0;
  let mode: 'file' | 'mic' = 'file';
  let fileUrl = '';
  const audio = h('audio', { controls: true, preload: 'auto', style: 'width:100%', 'aria-label': 'Audio file player' });
  const fftSel = select(['2048', '4096', '8192', '16384'].map((v) => ({ value: v, label: `${v} points` })), '8192', (v) => { for (const a of [an, fileAn]) if (a) a.fftSize = Number(v); });
  const spec = h('canvas', { class: 'spec__canvas', role: 'img', 'aria-label': 'Live frequency spectrum: level against frequency, 20 Hz to 20 kHz' });
  const gram = h('canvas', { class: 'spec__canvas spec__gram', role: 'img', 'aria-label': 'Spectrogram: time scrolls left, frequency rises upwards, brighter is louder' });
  const peakOut = h('b', { 'data-peak': '' }, '·');
  const noteOut = h('b', null, '·');
  const levelOut = h('b', null, '·');
  const micBtn = button('Start microphone', () => (mic ? stopMic() : startMic()), '');
  const fileBox = h('div', { class: 'stack' });
  const micBox = h('div', { class: 'stack', hidden: true }, h('div', { class: 'row' }, micBtn));
  const status = h('p', { class: 'muted', role: 'status', style: 'font-size:14px' }, 'Choose a file and press play, or switch to the microphone.');

  const makeAnalyser = (c: AudioContext) => { const a = c.createAnalyser(); a.fftSize = Number(fftSel.value); a.smoothingTimeConstant = 0.6; a.minDecibels = -110; a.maxDecibels = -10; return a; };
  const ensure = () => {
    fileCtx = fileCtx || new AudioContext();
    fileAn = fileAn || makeAnalyser(fileCtx);
    return { ac: fileCtx, an: fileAn };
  };
  const colors = () => { const cs = getComputedStyle(root); const v = (n: string) => cs.getPropertyValue(n).trim(); return { ink: v('--ink'), amber: v('--amber'), rule: v('--rule'), muted: v('--muted'), card: v('--card') }; };
  const size = (c: HTMLCanvasElement) => { const dpr = Math.min(2, devicePixelRatio || 1); const w = Math.round(c.clientWidth * dpr); const hh = Math.round(c.clientHeight * dpr); if (c.width !== w || c.height !== hh) { c.width = w; c.height = hh; } return { w, h: hh, dpr }; };
  let data = new Float32Array(0);
  function frame() {
    raf = requestAnimationFrame(frame);
    if (!an || !ac) return;
    if (data.length !== an.frequencyBinCount) data = new Float32Array(an.frequencyBinCount);
    an.getFloatFrequencyData(data);
    const sr = ac.sampleRate; const n = an.fftSize; const hi = Math.min(20000, sr / 2);
    const c = colors();
    // Spectrum.
    const s = size(spec); const g = spec.getContext('2d')!;
    g.clearRect(0, 0, s.w, s.h);
    g.font = `${10 * s.dpr}px monospace`; g.fillStyle = c.muted; g.strokeStyle = c.rule; g.lineWidth = 1;
    for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) { const x = logX(f, 20, hi) * s.w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, s.h); g.stroke(); g.fillText(f >= 1000 ? `${f / 1000}k` : String(f), x + 3, s.h - 4); }
    for (const d of [-30, -60, -90]) { const y = ((-10 - d) / 100) * s.h; g.beginPath(); g.moveTo(0, y); g.lineTo(s.w, y); g.stroke(); g.fillText(`${d} dB`, 3, y - 3); }
    g.beginPath();
    for (let x = 0; x < s.w; x++) {
      const f0 = logF(x / s.w, 20, hi); const f1 = logF((x + 1) / s.w, 20, hi);
      const k0 = Math.max(1, Math.floor((f0 * n) / sr)); const k1 = Math.max(k0, Math.min(data.length - 1, Math.floor((f1 * n) / sr)));
      let v = -Infinity; for (let k = k0; k <= k1; k++) v = Math.max(v, data[k]);
      const y = Math.max(0, Math.min(s.h, ((-10 - v) / 100) * s.h));
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.strokeStyle = c.ink; g.lineWidth = 1.5 * s.dpr; g.stroke();
    // Peak.
    const p = peakFrequency(data, sr, n, 20, hi, -85);
    if (p) {
      const x = logX(p.freq, 20, hi) * s.w;
      g.fillStyle = c.amber; g.fillRect(x - s.dpr, 0, 2 * s.dpr, s.h);
      peakOut.textContent = fmtHz(p.freq); peakOut.dataset.peak = p.freq.toFixed(1);
      const nt = noteOf(p.freq);
      noteOut.textContent = `${nt.name}${nt.octave} ${nt.cents >= 0 ? '+' : ''}${nt.cents.toFixed(0)}c`;
      levelOut.textContent = `${p.db.toFixed(0)} dB`;
    } else { peakOut.textContent = '·'; noteOut.textContent = '·'; levelOut.textContent = 'quiet'; }
    // Spectrogram: scroll left one column and draw the newest on the right.
    const q = size(gram); const gg = gram.getContext('2d')!;
    gg.drawImage(gram, -2, 0);
    for (let y = 0; y < q.h; y++) {
      const f = logF(1 - y / q.h, 20, hi); const k = Math.min(data.length - 1, Math.round((f * n) / sr));
      const v = Math.max(0, Math.min(1, (data[k] + 100) / 80));
      gg.fillStyle = v < 0.05 ? c.card : `color-mix(in srgb, ${v > 0.6 ? c.amber : c.ink} ${Math.round((v > 0.6 ? (v - 0.6) / 0.4 : v / 0.6) * 100)}%, ${v > 0.6 ? c.ink : c.card})`;
      gg.fillRect(q.w - 2, y, 2, 1);
    }
  }
  const run = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); };
  const halt = () => { cancelAnimationFrame(raf); };

  function useFile(f: File) {
    ctx.error(null);
    const { ac: a, an: nd } = ensure();
    if (!mediaSrc) { mediaSrc = a.createMediaElementSource(audio); mediaSrc.connect(nd); nd.connect(a.destination); }
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    fileUrl = URL.createObjectURL(f); audio.src = fileUrl;
    status.textContent = `${f.name} loaded. Press play.`;
  }
  audio.addEventListener('play', () => { const f = ensure(); ac = f.ac; an = f.an; void ac.resume(); run(); status.textContent = 'Playing and analysing.'; });
  audio.addEventListener('pause', () => { halt(); status.textContent = 'Paused.'; });
  audio.addEventListener('error', () => { if (audio.src) ctx.error('This browser cannot play that file, so it cannot be analysed live. Try converting it to MP3 or WAV first.'); });
  async function startMic() {
    ctx.error(null); micBtn.disabled = true;
    try {
      audio.pause();
      mic = await openMic({ raw: true });
      // The microphone has its own context; analyse there (it is not connected to the speakers).
      an = makeAnalyser(mic.ctx);
      mic.source.connect(an);
      ac = mic.ctx;
      micBtn.textContent = 'Stop microphone'; status.textContent = 'Listening to the microphone.';
      run();
    } catch (e) { ctx.error(e instanceof Error ? e.message : String(e)); mic = null; }
    finally { micBtn.disabled = false; }
  }
  function stopMic() {
    halt(); mic?.stop(); mic = null;
    ac = null; an = null;
    micBtn.textContent = 'Start microphone'; status.textContent = 'Microphone off.';
  }
  const drop = dropZone({
    accept: AUDIO_ACCEPT, multiple: false, label: 'Drop an audio file to analyse', hint: 'It plays here while the spectrum runs. Nothing is uploaded.',
    onFiles: ([f]) => useFile(f),
    onReject: (bad) => ctx.error(`${bad[0].name} is not an audio file. The analyser opens MP3, WAV, M4A, OGG, Opus and FLAC.`),
  });
  fileBox.append(drop, audio);
  stopOnLeave(() => { audio.pause(); stopMic(); void fileCtx?.close(); });
  root.append(h('style', null, CSS),
    h('div', { class: 'field' }, h('p', { class: 'label' }, 'Source'), segmented('Source', [{ value: 'file', label: 'Audio file' }, { value: 'mic', label: 'Microphone' }], mode, (v) => {
      mode = v as 'file' | 'mic'; fileBox.hidden = mode !== 'file'; micBox.hidden = mode !== 'mic';
      if (mode === 'file' && mic) stopMic();
      if (mode === 'mic') audio.pause();
    })),
    fileBox, micBox, status,
    h('div', { class: 'stat-row' }, h('div', { class: 'stat' }, peakOut, h('span', null, 'Peak frequency')), h('div', { class: 'stat' }, noteOut, h('span', null, 'Nearest note')), h('div', { class: 'stat' }, levelOut, h('span', null, 'Peak level'))),
    spec, gram,
    h('div', { class: 'grid-2' }, field('FFT size', fftSel, 'Larger is finer in frequency, slower to react.')));
  if (ctx.initialFiles[0]) useFile(ctx.initialFiles[0]);
}
