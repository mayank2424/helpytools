import type { ToolContext } from '../../kit/types';
import { h, field, button, select, announce } from '../../kit/dom';
import { rmsDb, meterPos, realName, isBluetoothHeadset, verdict, VERDICT_TEXT } from './logic';

const CSS = `
.am .am-meter{position:relative;height:18px;border:1px solid var(--rule-strong);border-radius:999px;background:var(--paper-2);overflow:hidden}
.am .am-meter b{position:absolute;inset:0 auto 0 0;width:0;background:var(--ok);transition:width .05s linear}
.am .am-meter i{position:absolute;top:0;bottom:0;width:2px;background:var(--ink);left:0}
.am .am-scale{display:flex;justify-content:space-between;font:400 11px/1 var(--mono);color:var(--muted)}
.am .am-rec[data-on="1"]{background:var(--amber);border-color:var(--amber);color:#1B1A17}
.am audio{width:100%}
`;
const SECONDS = 5;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let stream: MediaStream | null = null;
  let ac: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let raf = 0;
  let peakHold = -Infinity;
  let recording: { peak: number; sum: number; n: number } | null = null;
  let url = '';

  const inputs = select([], '', (v) => open(v));
  const inputField = field('Microphone', inputs);
  const meterFill = h('b'); const peakMark = h('i');
  const meter = h('div', { class: 'am-meter', role: 'meter', 'aria-label': 'Input level', 'aria-valuemin': '-60', 'aria-valuemax': '0' }, meterFill, peakMark);
  const info = h('dl', { class: 'kv', 'data-mic-info': '' });
  const notice = h('div');
  const result = h('p', { 'aria-live': 'polite', 'data-mic-result': '' });
  const audio = h('audio', { controls: true, hidden: true, 'aria-label': 'Your recording' }) as HTMLAudioElement;
  const recBtn = button(`Record ${SECONDS} seconds`, () => record(), 'ghost', { class: 'am-rec', disabled: true, 'data-record': '' });
  const live = h('div', { class: 'stack', hidden: true }, inputField, h('div', { class: 'stack', style: 'gap:6px' }, meter, h('div', { class: 'am-scale', 'aria-hidden': 'true' }, h('span', null, '-60 dB'), h('span', null, '-30'), h('span', null, '0'))), info, notice, h('div', { class: 'row' }, recBtn), result, audio);
  const startBtn = button('Check microphones', () => open(), 'amber', { 'data-check': '' });

  function stop() {
    cancelAnimationFrame(raf);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    ac?.close().catch(() => undefined); ac = null; analyser = null;
  }

  async function open(deviceId?: string) {
    ctx.error(null);
    stop();
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: deviceId ? { deviceId: { exact: deviceId } } : true });
    } catch (e) {
      const name = (e as DOMException)?.name;
      if (deviceId && (name === 'OverconstrainedError' || name === 'NotFoundError')) return open();
      ctx.error(name === 'NotAllowedError'
        ? 'Microphone access was blocked. Allow it in the address bar, and on a Mac check System Settings, Privacy and Security, Microphone for your browser.'
        : name === 'NotFoundError' ? 'No microphone was found. Connect one, or check that AirPods are connected to this Mac.' : 'The microphone could not be opened. Close other apps that may be using it and try again.');
      return;
    }
    const track = stream.getAudioTracks()[0];
    const devs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId !== 'default' && d.deviceId !== 'communications');
    const current = track.getSettings().deviceId || '';
    inputs.replaceChildren(...devs.map((d, i) => h('option', { value: d.deviceId }, realName(d.label) || `Microphone ${i + 1}`)));
    if (current) inputs.value = current;
    const label = realName(track.label || devs.find((d) => d.deviceId === current)?.label || '');
    const s = track.getSettings();
    info.replaceChildren(
      h('dt', null, 'In use'), h('dd', null, label || 'Unnamed microphone'),
      h('dt', null, 'Sample rate'), h('dd', null, s.sampleRate ? `${(s.sampleRate / 1000).toLocaleString('en-US')} kHz` : 'Not reported by this browser'),
      h('dt', null, 'Channels'), h('dd', null, s.channelCount ? String(s.channelCount) : 'Not reported'));
    notice.replaceChildren(...(isBluetoothHeadset(label)
      ? [h('p', { class: 'notice', 'data-bt-notice': '' }, `${label} is a Bluetooth headset. While its microphone is in use, Bluetooth switches to hands-free mode and what you hear in your ears gets worse too. For better sound on calls, pick the Mac microphone here and in your call app.`)]
      : []));
    ac = new AudioContext();
    analyser = ac.createAnalyser();
    analyser.fftSize = 2048;
    ac.createMediaStreamSource(stream).connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    peakHold = -Infinity;
    let holdAt = 0;
    const tick = (t: number) => {
      if (!analyser) return;
      analyser.getFloatTimeDomainData(buf);
      const db = rmsDb(buf);
      let pk = 0; for (let i = 0; i < buf.length; i++) pk = Math.max(pk, Math.abs(buf[i]));
      const pkDb = pk > 0 ? 20 * Math.log10(pk) : -Infinity;
      if (pkDb > peakHold || t - holdAt > 1500) { peakHold = pkDb; holdAt = t; }
      meterFill.style.width = `${meterPos(db) * 100}%`;
      peakMark.style.left = `calc(${meterPos(peakHold) * 100}% - 2px)`;
      meter.setAttribute('aria-valuenow', Number.isFinite(db) ? String(Math.round(db)) : '-60');
      if (recording) { recording.peak = Math.max(recording.peak, pkDb); if (Number.isFinite(db)) { recording.sum += db; recording.n++; } }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    live.hidden = false;
    startBtn.hidden = true;
    recBtn.disabled = typeof MediaRecorder === 'undefined';
    announce(`Listening to ${label || 'the microphone'}.`);
  }

  async function record() {
    if (!stream) return;
    const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    recording = { peak: -Infinity, sum: 0, n: 0 };
    recBtn.dataset.on = '1'; recBtn.disabled = true;
    let left = SECONDS;
    recBtn.textContent = `Recording, ${left} s`;
    const timer = setInterval(() => { left--; recBtn.textContent = `Recording, ${left} s`; }, 1000);
    const done = new Promise<void>((res) => { rec.onstop = () => res(); });
    rec.start();
    setTimeout(() => rec.state !== 'inactive' && rec.stop(), SECONDS * 1000);
    await done;
    clearInterval(timer);
    const r = recording; recording = null;
    recBtn.dataset.on = '0'; recBtn.disabled = false; recBtn.textContent = `Record ${SECONDS} seconds again`;
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType || type || 'audio/webm' }));
    audio.src = url; audio.hidden = false;
    const v = verdict(r.peak, r.n ? r.sum / r.n : -Infinity);
    result.textContent = VERDICT_TEXT[v];
    result.className = v === 'good' ? '' : 'notice';
    announce(`${VERDICT_TEXT[v]} Press play to hear your recording.`);
  }

  root.classList.add('am');
  root.append(h('style', null, CSS), h('div', { class: 'stack' },
    h('p', { class: 'muted' }, 'HelpyTools listens only while this page is open and records only when you press Record. Nothing is uploaded.'),
    h('div', { class: 'row' }, startBtn), live));
  if (!navigator.mediaDevices?.getUserMedia) { startBtn.disabled = true; ctx.error('This browser cannot open a microphone here. Use a recent Chrome, Edge, Safari or Firefox.'); }
  const onDevices = () => { if (stream) open(inputs.value || undefined); };
  navigator.mediaDevices?.addEventListener?.('devicechange', onDevices);
  return () => { stop(); if (url) URL.revokeObjectURL(url); navigator.mediaDevices?.removeEventListener?.('devicechange', onDevices); };
}
