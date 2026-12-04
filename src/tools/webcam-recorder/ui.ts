import type { ToolContext } from '../../kit/types';
import { h, button, checkbox, announce, loader, field, select, segmented } from '../../kit/dom';
import { formatBytes } from '../../kit/format';
import { stopOnLeave } from '../convert-audio/mic';
import { captureSupport, recordingName, clock } from '../screen-recorder/logic';
import { REC_CSS, recorderMime, startRecording, finalize, playback, timerUi, stopStreams } from '../screen-recorder/recorder';
import { deviceOptions, mediaConstraints, cameraError } from './logic';

export function mount(root: HTMLElement, ctx: ToolContext) {
  const support = captureSupport({
    secure: window.isSecureContext,
    api: !!navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function',
    recorder: typeof MediaRecorder !== 'undefined',
  });
  const choice = recorderMime();
  let stream: MediaStream | null = null;
  let session: ReturnType<typeof startRecording> | null = null;
  let release: (() => void) | null = null;
  let quality: '720' | '1080' = '720';
  let opening = false;

  const timer = timerUi();
  const live = h('video', { muted: true, playsInline: true, autoplay: true, class: 'is-mirrored', 'aria-label': 'Camera preview' }) as HTMLVideoElement;
  live.muted = true;
  const liveWrap = h('div', { class: 'rc-live', hidden: true }, live, timer.badge);
  const camSel = select([{ value: '', label: 'Default camera' }], '', () => reopen());
  const micSel = select([{ value: '', label: 'Default microphone' }], '', () => reopen());
  const sound = checkbox('Record sound', true, () => { micField.hidden = !sound.input.checked; reopen(); });
  const mirror = checkbox('Mirror the preview', true, (v) => live.classList.toggle('is-mirrored', v));
  const micField = field('Microphone', micSel);
  const status = h('p', { class: 'muted', role: 'status', style: 'font-size:14px;text-align:center' });
  const camBtn = button('Start camera', () => void open(), '', { 'data-camera': '' });
  const recBtn = button('Record', () => void record(), '', { hidden: true, 'data-record': '' });
  const pauseBtn = button('Pause', () => togglePause(), 'ghost', { hidden: true, 'data-pause': '' });
  const stopBtn = button('Stop', () => session?.stop(), 'amber', { hidden: true, 'data-stop': '' });
  const offBtn = button('Turn camera off', () => { if (!session) close(); }, 'ghost', { hidden: true });
  const panel = h('div', { class: 'panel stack rc-panel', 'data-state': 'idle' }, timer.time, h('div', { class: 'row', style: 'justify-content:center' }, camBtn, recBtn, pauseBtn, stopBtn, offBtn), status);
  const opts = h('div', { class: 'panel stack' },
    h('div', { class: 'rc-opts' }, field('Camera', camSel), micField),
    h('div', { class: 'rc-opts' }, field('Quality', segmented('Quality', [{ value: '720', label: '720p' }, { value: '1080', label: '1080p' }], quality, (v) => { quality = v as typeof quality; reopen(); }), 'The camera may give less if it can\'t do this.'), h('div', { class: 'stack', style: 'gap:0' }, sound, mirror)),
    h('p', { class: 'muted', style: 'font-size:13px' }, 'Mirroring only changes the preview. The recording is saved the way others see you.'));
  const after = h('div', { class: 'stack', hidden: true });

  function setState(s: 'off' | 'ready' | 'recording' | 'paused' | 'saving') {
    panel.dataset.state = s === 'paused' ? 'paused' : s === 'recording' ? 'recording' : 'idle';
    const rec = s === 'recording' || s === 'paused';
    camBtn.hidden = s !== 'off'; recBtn.hidden = s !== 'ready'; offBtn.hidden = s !== 'ready';
    pauseBtn.hidden = !rec; stopBtn.hidden = !rec;
    pauseBtn.textContent = s === 'paused' ? 'Resume' : 'Pause';
    camSel.disabled = micSel.disabled = sound.input.disabled = rec || s === 'saving';
  }

  async function fillDevices() {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const cur = { cam: stream?.getVideoTracks()[0]?.getSettings().deviceId || camSel.value, mic: stream?.getAudioTracks()[0]?.getSettings().deviceId || micSel.value };
      const cams = deviceOptions(all, 'videoinput');
      const mics = deviceOptions(all, 'audioinput');
      camSel.replaceChildren(...(cams.length ? cams : [{ value: '', label: 'Default camera' }]).map((o) => h('option', { value: o.value }, o.label)));
      micSel.replaceChildren(...(mics.length ? mics : [{ value: '', label: 'Default microphone' }]).map((o) => h('option', { value: o.value }, o.label)));
      if (cams.some((c) => c.value === cur.cam)) camSel.value = cur.cam;
      if (mics.some((m) => m.value === cur.mic)) micSel.value = cur.mic;
    } catch { /* keep the defaults */ }
  }

  const reopen = () => { if (stream) void open(); };
  async function open() {
    if (support !== 'ok' || session || opening) return;
    ctx.error(null);
    opening = true; camBtn.disabled = true;
    stopStreams(stream); stream = null;
    try {
      try {
        stream = await navigator.mediaDevices.getUserMedia(mediaConstraints(camSel.value, sound.input.checked ? micSel.value : null, quality));
      } catch (e) {
        throw new Error(cameraError(e instanceof DOMException ? e.name : ''));
      }
      live.srcObject = stream;
      void live.play().catch(() => undefined);
      liveWrap.hidden = false;
      await fillDevices();
      const st = stream.getVideoTracks()[0]?.getSettings() || {};
      status.textContent = `Camera on${st.width ? `, ${st.width}x${st.height}` : ''}${stream.getAudioTracks().length ? ', with sound' : ', no sound'}. Press Record when you are ready. Saved as ${choice?.label || 'the browser default'}.`;
      setState('ready');
      announce('Camera on.');
    } catch (e) {
      setState('off');
      liveWrap.hidden = true;
      ctx.error(e instanceof Error ? e.message : String(e));
    } finally { opening = false; camBtn.disabled = false; }
  }

  function close() {
    stopStreams(stream); stream = null;
    live.srcObject = null; liveWrap.hidden = true;
    setState('off');
    status.textContent = 'Camera off.';
  }

  async function record() {
    if (!stream) return;
    ctx.error(null); ctx.reset();
    release?.(); release = null; after.hidden = true;
    try {
      session = startRecording(stream, choice, (ms, state) => timer.set(ms, state));
    } catch (e) { ctx.error(e instanceof Error ? `Recording could not start: ${e.message}` : 'Recording could not start.'); return; }
    setState('recording');
    status.textContent = 'Recording.';
    announce('Recording started.');
    try {
      const rec = await session.done;
      session = null;
      setState('saving');
      timer.set(rec.ms, 'idle');
      if (!rec.blob.size) { setState(stream ? 'ready' : 'off'); ctx.error('The recording came out empty. Try again and record for at least a second.'); return; }
      after.replaceChildren(loader('your recording', 'Saving it on this device. Nothing is uploaded.')); after.hidden = false;
      const { file, info } = await finalize(rec, recordingName('webcam-recording', new Date()));
      const play = playback(file, 'Your webcam recording');
      release = play.release;
      after.replaceChildren(h('p', { class: 'label' }, 'Watch it back'), play.el);
      setState(stream ? 'ready' : 'off');
      const kind = file.type.includes('mp4') ? 'MP4' : 'WebM';
      status.textContent = `Recorded ${clock(rec.ms)} as ${kind}. Press Record to make another.`;
      ctx.emitResult({ files: [file], summary: `Webcam recording of ${clock(rec.ms)}, ${formatBytes(file.size)}, saved as ${kind}.` });
      ctx.statement({
        title: 'Recording statement',
        lines: [
          { label: 'Camera', value: (camSel.selectedOptions[0]?.textContent || 'default').slice(0, 28) },
          { label: 'Resolution', value: info?.width ? `${info.width}x${info.height}` : 'unknown' },
          { label: 'Sound', value: info ? (info.acodec ? 'yes' : 'none') : sound.input.checked ? 'yes' : 'none' },
          { label: 'Format', value: kind },
          { label: 'Size', value: formatBytes(file.size) },
          { label: 'Uploaded', value: '0 bytes' },
        ],
        total: { label: 'LENGTH', value: clock(rec.ms) },
      });
      announce(`Recording stopped, ${clock(rec.ms)} long.`);
    } catch (e) {
      session = null;
      setState(stream ? 'ready' : 'off');
      ctx.error(e instanceof Error ? e.message : String(e));
    }
  }

  function togglePause() {
    if (!session) return;
    if (session.state === 'recording') { session.pause(); setState('paused'); status.textContent = 'Paused.'; announce('Paused.'); }
    else if (session.state === 'paused') { session.resume(); setState('recording'); status.textContent = 'Recording.'; announce('Recording again.'); }
  }

  if (support !== 'ok' || !choice) {
    const msg = support === 'insecure' ? 'The camera is only available on a secure (https) page.'
      : support === 'no-api' ? "This browser doesn't let web pages use the camera. Try a recent Chrome, Edge, Firefox or Safari."
        : "This browser can't record video (it has no MediaRecorder for video). Try a recent Chrome, Edge, Firefox or Safari.";
    camBtn.disabled = true;
    root.append(h('style', null, REC_CSS), h('p', { class: 'notice notice--err', 'data-no-capture': '' }, msg), panel);
    status.textContent = 'Recording is not available here.';
    return;
  }
  status.textContent = 'Press Start camera and allow the camera when your browser asks.';
  stopOnLeave(() => { session?.stop(); stopStreams(stream); stream = null; });
  root.append(h('style', null, REC_CSS), liveWrap, panel, opts, after);
  return () => { session?.stop(); stopStreams(stream); release?.(); };
}
