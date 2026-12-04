import type { ToolContext } from '../../kit/types';
import { h, button, announce, progress } from '../../kit/dom';
import { makeFile } from '../../kit/files';
import { formatBytes, formatDuration } from '../../kit/format';
import { openMic, stopOnLeave, type Mic } from '../convert-audio/mic';
import { runAudio, isAbort, player, detectOutputs } from '../convert-audio/client';
import { FORMATS } from '../convert-audio/logic';
import type { EncodeResult } from '../convert-audio/jobs';
import { pickMimeType, peakDb, meterFill, elapsed } from './logic';

const CSS = `
.rec { display: flex; flex-direction: column; gap: 16px; align-items: center; padding: 28px 16px; text-align: center; }
.rec__time { font: 700 clamp(44px, 11vw, 80px)/1 var(--mono); letter-spacing: -0.03em; }
.rec[data-state='recording'] .rec__time { color: var(--err); }
.rec__meter { position: relative; width: min(100%, 520px); height: 14px; border-radius: 999px; background: var(--paper-2); border: 1px solid var(--rule); overflow: hidden; }
.rec__fill { position: absolute; inset: 0 auto 0 0; width: 0; background: var(--ok); transition: width 0.05s linear; }
.rec__fill[data-hot='1'] { background: var(--err); }
.rec__db { font: 400 13px/1 var(--mono); color: var(--muted); min-height: 1em; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let mic: Mic | null = null;
  let rec: MediaRecorder | null = null;
  let chunks: Blob[] = [];
  let t0 = 0; let acc = 0; let raf = 0;
  let recording: File | null = null;
  const choice = pickMimeType((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t));
  const time = h('div', { class: 'rec__time', 'aria-hidden': 'true' }, '0:00.0');
  const fill = h('div', { class: 'rec__fill' });
  const meter = h('div', { class: 'rec__meter', role: 'meter', 'aria-label': 'Input level', 'aria-valuemin': '-60', 'aria-valuemax': '0', 'aria-valuenow': '-60' }, fill);
  const db = h('div', { class: 'rec__db' }, 'Level appears when recording');
  const status = h('p', { role: 'status', class: 'muted', style: 'font-size:14px' }, `Press Record to start. Recordings are saved as ${choice.label}.`);
  const recBtn = button('Record', () => (rec ? stop() : start()), '');
  const pauseBtn = button('Pause', () => togglePause(), 'ghost', { hidden: true });
  const panel = h('div', { class: 'panel rec', 'data-state': 'idle' }, time, meter, db, h('div', { class: 'row', style: 'justify-content:center' }, recBtn, pauseBtn), status);
  const after = h('div', { class: 'panel stack', hidden: true });
  const prog = progress();
  const ms = () => acc + (rec?.state === 'recording' ? performance.now() - t0 : 0);

  async function start() {
    ctx.error(null); ctx.reset(); after.hidden = true;
    if (typeof MediaRecorder === 'undefined') { ctx.error('This browser cannot record audio (it has no MediaRecorder). Try a recent Chrome, Edge, Firefox or Safari.'); return; }
    recBtn.disabled = true;
    try {
      mic = await openMic();
      const an = mic.ctx.createAnalyser(); an.fftSize = 2048;
      mic.source.connect(an);
      const buf = new Float32Array(an.fftSize);
      rec = new MediaRecorder(mic.stream, choice.mime ? { mimeType: choice.mime } : undefined);
      chunks = [];
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = () => finish();
      rec.start(250);
      t0 = performance.now(); acc = 0;
      panel.dataset.state = 'recording';
      recBtn.textContent = 'Stop'; pauseBtn.hidden = false; pauseBtn.textContent = 'Pause';
      status.textContent = 'Recording.';
      announce('Recording started.');
      const loop = () => {
        raf = requestAnimationFrame(loop);
        an.getFloatTimeDomainData(buf);
        const d = rec?.state === 'paused' ? -90 : peakDb(buf);
        fill.style.width = `${meterFill(d) * 100}%`;
        fill.dataset.hot = d > -1 ? '1' : '0';
        meter.setAttribute('aria-valuenow', String(Math.round(Math.max(-60, d))));
        db.textContent = d <= -90 ? 'Silence' : `${d.toFixed(0)} dBFS peak${d > -1 ? ', too loud' : ''}`;
        time.textContent = elapsed(ms());
      };
      raf = requestAnimationFrame(loop);
    } catch (e) {
      ctx.error(e instanceof Error ? e.message : String(e));
      mic?.stop(); mic = null; rec = null;
    } finally { recBtn.disabled = false; }
  }
  function togglePause() {
    if (!rec) return;
    if (rec.state === 'recording') { rec.pause(); acc += performance.now() - t0; pauseBtn.textContent = 'Resume'; panel.dataset.state = 'paused'; status.textContent = 'Paused.'; }
    else if (rec.state === 'paused') { rec.resume(); t0 = performance.now(); pauseBtn.textContent = 'Pause'; panel.dataset.state = 'recording'; status.textContent = 'Recording.'; }
  }
  function stop() {
    if (!rec) return;
    if (rec.state === 'recording') acc += performance.now() - t0;
    rec.stop();
  }
  function release() { cancelAnimationFrame(raf); mic?.stop(); mic = null; }
  function finish() {
    release();
    const type = rec?.mimeType || choice.mime || 'audio/webm';
    rec = null;
    const ext = /mp4/.test(type) ? 'm4a' : /ogg/.test(type) ? 'ogg' : 'webm';
    const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
    recording = makeFile(new Blob(chunks, { type: type.split(';')[0] }), `recording-${stamp}.${ext}`, type.split(';')[0]);
    panel.dataset.state = 'idle';
    recBtn.textContent = 'Record new'; pauseBtn.hidden = true;
    fill.style.width = '0'; db.textContent = 'Stopped';
    status.textContent = `Recorded ${elapsed(acc)}.`;
    announce(`Recording stopped, ${elapsed(acc)} long.`);
    publish([recording]);
    after.replaceChildren(h('p', { class: 'label' }, 'Listen back'), player(recording, 'Your recording'),
      h('p', { class: 'muted', style: 'font-size:14px' }, 'Also save it as:'),
      h('div', { class: 'row' }, button('WAV', () => convert('wav'), 'ghost'), button('MP3', () => convert('mp3'), 'ghost')), prog.el);
    after.hidden = false;
  }
  function publish(files: File[], extra?: string) {
    ctx.reset();
    ctx.emitResult({ files, summary: `Recording of ${elapsed(acc)} ready${extra ? `, ${extra}` : ''}.` });
    ctx.statement({
      title: 'Recording statement',
      lines: [...files.map((f) => ({ label: f.name.split('.').pop()!.toUpperCase(), value: formatBytes(f.size) })), { label: 'Recorded with', value: choice.label }, { label: 'Uploaded', value: '0 bytes' }],
      total: { label: 'LENGTH', value: elapsed(acc) },
    });
  }
  async function convert(fmt: 'wav' | 'mp3') {
    if (!recording) return;
    const t = performance.now();
    try {
      if (fmt === 'mp3' && !(await detectOutputs()).ok.mp3) { ctx.error('MP3 encoding is not available in this browser.'); return; }
      const res = await runAudio<EncodeResult>({ kind: 'convert', source: { file: recording }, output: { format: fmt, bitrate: 128000 } }, { onProgress: (p, l) => prog.set(p, l || 'Converting') });
      const f = makeFile(res.bytes as BlobPart, recording.name.replace(/\.\w+$/, `.${FORMATS[fmt].ext}`), FORMATS[fmt].mime);
      publish([recording, f], `${fmt.toUpperCase()} added in ${formatDuration(performance.now() - t)}`);
    } catch (e) { if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e)); }
    finally { prog.hide(); }
  }
  stopOnLeave(() => { if (rec && rec.state !== 'inactive') { rec.onstop = null; rec.stop(); } rec = null; release(); });
  root.append(h('style', null, CSS), panel, after);
}
