import type { ToolContext } from '../../kit/types';
import { h, button, checkbox, announce, loader } from '../../kit/dom';
import { formatBytes } from '../../kit/format';
import { stopOnLeave } from '../convert-audio/mic';
import { captureSupport, audioPlan, recordingName, clock } from './logic';
import { REC_CSS, recorderMime, startRecording, finalize, playback, timerUi, stopStreams } from './recorder';

const NO_CAPTURE = "This browser can't record the screen. Screen recording needs a desktop browser such as Chrome, Edge, Firefox or Safari; most phones and tablets don't offer it to web pages.";

export function mount(root: HTMLElement, ctx: ToolContext) {
  const support = captureSupport({
    secure: window.isSecureContext,
    api: !!navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function',
    recorder: typeof MediaRecorder !== 'undefined',
  });
  const choice = recorderMime();
  let screen: MediaStream | null = null;
  let mic: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  let session: ReturnType<typeof startRecording> | null = null;
  let release: (() => void) | null = null;
  let info: { w: number; h: number; surface: string } = { w: 0, h: 0, surface: '' };
  let sound = 'none';

  const timer = timerUi();
  const sys = checkbox('Record sound from the tab or system', true);
  const micBox = checkbox('Record my microphone', false);
  const live = h('video', { muted: true, playsInline: true, autoplay: true, 'aria-label': 'Live view of what is being recorded' }) as HTMLVideoElement;
  live.muted = true;
  const liveWrap = h('div', { class: 'rc-live', hidden: true }, live, timer.badge);
  const status = h('p', { class: 'muted', role: 'status', style: 'font-size:14px;text-align:center' });
  const startBtn = button('Start recording', () => void start(), '', { 'data-rec-start': '' });
  const pauseBtn = button('Pause', () => togglePause(), 'ghost', { hidden: true, 'data-pause': '' });
  const stopBtn = button('Stop', () => session?.stop(), 'amber', { hidden: true, 'data-stop': '' });
  const panel = h('div', { class: 'panel stack rc-panel', 'data-state': 'idle' }, timer.time, h('div', { class: 'row', style: 'justify-content:center' }, startBtn, pauseBtn, stopBtn), status);
  const opts = h('div', { class: 'panel stack' },
    h('div', { class: 'rc-opts' }, sys, micBox),
    h('p', { class: 'muted', style: 'font-size:13px' }, "Chrome and Edge can share a tab's sound; for a window or the whole screen it depends on your system. Your browser asks what to share when you press Start."));
  const after = h('div', { class: 'stack', hidden: true });
  const fmtLine = choice ? `Recordings are saved as ${choice.label}${choice.ext === 'webm' ? ', because this browser records WebM rather than MP4' : ''}.` : '';

  function setState(s: 'idle' | 'recording' | 'paused' | 'saving') {
    panel.dataset.state = s;
    startBtn.hidden = s !== 'idle'; pauseBtn.hidden = s === 'idle' || s === 'saving'; stopBtn.hidden = s === 'idle' || s === 'saving';
    pauseBtn.textContent = s === 'paused' ? 'Resume' : 'Pause';
    sys.input.disabled = micBox.input.disabled = s !== 'idle';
  }

  async function start() {
    ctx.error(null); ctx.reset();
    if (support !== 'ok') return;
    startBtn.disabled = true;
    try {
      try {
        screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30 } }, audio: sys.input.checked });
      } catch (e) {
        const n = e instanceof DOMException ? e.name : '';
        throw new Error(n === 'NotAllowedError' ? 'Screen sharing was cancelled or blocked. Press Start recording and choose a tab, window or screen to share.' : n === 'NotFoundError' ? 'There was nothing to share. Press Start recording and choose a tab, window or screen.' : 'Screen sharing could not be started in this browser.');
      }
      if (micBox.input.checked) {
        try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
        catch { announce('The microphone was not available, so recording without it.'); status.textContent = 'The microphone was blocked or not found, so it is not being recorded.'; mic = null; }
      }
      const vt = screen.getVideoTracks()[0];
      const st = vt.getSettings() as MediaTrackSettings & { displaySurface?: string };
      info = { w: st.width || 0, h: st.height || 0, surface: st.displaySurface || '' };
      const sysTrack = screen.getAudioTracks()[0] || null;
      const micTrack = mic?.getAudioTracks()[0] || null;
      const plan = audioPlan(!!micTrack, !!sysTrack);
      let audio: MediaStreamTrack | null = null;
      if (plan === 'mix') {
        audioCtx = new AudioContext();
        const dest = audioCtx.createMediaStreamDestination();
        audioCtx.createMediaStreamSource(new MediaStream([sysTrack!])).connect(dest);
        audioCtx.createMediaStreamSource(new MediaStream([micTrack!])).connect(dest);
        audio = dest.stream.getAudioTracks()[0];
      } else audio = sysTrack || micTrack;
      sound = plan === 'mix' ? 'tab or system sound and microphone' : plan === 'system' ? 'tab or system sound' : plan === 'mic' ? 'microphone' : 'none';
      const stream = new MediaStream(audio ? [vt, audio] : [vt]);
      live.srcObject = screen;
      void live.play().catch(() => undefined);
      liveWrap.hidden = false; after.hidden = true;
      release?.(); release = null;
      session = startRecording(stream, choice, (ms, state) => timer.set(ms, state));
      vt.addEventListener('ended', () => session?.stop());
      setState('recording');
      status.textContent = `Recording${sound === 'none' ? ' without sound' : ` with ${sound}`}. ${sys.input.checked && !sysTrack ? 'No tab or system sound was shared. ' : ''}Stop here or with the browser's Stop sharing button.`;
      announce('Recording started.');
      const rec = await session.done;
      await finish(rec);
    } catch (e) {
      cleanup();
      setState('idle');
      ctx.error(e instanceof Error ? e.message : String(e));
    } finally { startBtn.disabled = false; }
  }

  function togglePause() {
    if (!session) return;
    if (session.state === 'recording') { session.pause(); setState('paused'); status.textContent = 'Paused.'; announce('Paused.'); }
    else if (session.state === 'paused') { session.resume(); setState('recording'); status.textContent = 'Recording.'; announce('Recording again.'); }
  }

  function cleanup() {
    stopStreams(screen, mic);
    screen = mic = null;
    void audioCtx?.close().catch(() => undefined); audioCtx = null;
    live.srcObject = null; liveWrap.hidden = true;
    session = null;
  }

  async function finish(rec: { blob: Blob; type: string; ms: number }) {
    cleanup();
    setState('saving');
    timer.set(rec.ms, 'idle');
    if (!rec.blob.size) { setState('idle'); ctx.error('The recording came out empty. Try again, and keep sharing for at least a second.'); return; }
    const wait = loader('your recording', 'Saving it on this device. Nothing is uploaded.');
    after.replaceChildren(wait); after.hidden = false;
    const { file, info: probe } = await finalize(rec, recordingName('screen-recording', new Date()));
    const play = playback(file, 'Your screen recording');
    release = play.release;
    after.replaceChildren(h('p', { class: 'label' }, 'Watch it back'), play.el);
    setState('idle');
    startBtn.textContent = 'Record again';
    const kind = file.type.includes('mp4') ? 'MP4' : 'WebM';
    status.textContent = `Recorded ${clock(rec.ms)} as ${kind}.`;
    ctx.emitResult({ files: [file], summary: `Screen recording of ${clock(rec.ms)}, ${formatBytes(file.size)}, saved as ${kind}${kind === 'WebM' ? ' (this browser records WebM, not MP4)' : ''}.` });
    ctx.statement({
      title: 'Recording statement',
      lines: [
        { label: 'Shared', value: info.surface === 'browser' ? 'a tab' : info.surface === 'window' ? 'a window' : info.surface === 'monitor' ? 'a screen' : 'screen' },
        { label: 'Resolution', value: probe?.width ? `${probe.width}x${probe.height}` : info.w ? `${info.w}x${info.h}` : 'unknown' },
        { label: 'Sound', value: sound },
        { label: 'Format', value: choice?.ext === extFor(file) ? choice.label : kind },
        { label: 'Size', value: formatBytes(file.size) },
        { label: 'Uploaded', value: '0 bytes' },
      ],
      total: { label: 'LENGTH', value: clock(rec.ms) },
    });
    announce(`Recording stopped, ${clock(rec.ms)} long.`);
  }
  const extFor = (f: File) => (f.type.includes('mp4') ? 'mp4' : 'webm');

  if (support !== 'ok' || !choice) {
    const msg = support === 'insecure' ? 'Screen recording only works on a secure (https) page.' : support === 'no-recorder' || !choice ? "This browser can't record video (it has no MediaRecorder for video). Try a recent desktop Chrome, Edge, Firefox or Safari." : NO_CAPTURE;
    startBtn.disabled = true;
    root.append(h('style', null, REC_CSS), h('p', { class: 'notice notice--err', 'data-no-capture': '' }, msg), panel);
    status.textContent = 'Recording is not available here.';
    return;
  }
  status.textContent = `Press Start recording, then choose a tab, window or screen. ${fmtLine}`;
  stopOnLeave(() => { if (session) { session.stop(); } cleanup(); });
  root.append(h('style', null, REC_CSS), opts, liveWrap, panel, after);
  return () => { session?.stop(); cleanup(); release?.(); };
}
