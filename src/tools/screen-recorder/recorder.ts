/**
 * Page-side recording core for the screen and webcam recorders: MediaRecorder with pause and a timer, then a
 * remux in the media worker so the saved file has a duration and can be seeked.
 */
import { h } from '../../kit/dom';
import { runMedia } from '../convert-video/common';
import type { JobResult } from '../convert-video/jobs';
import { pickVideoMime, extForType, elapsedMs, clock, type VideoMime } from './logic';

export const REC_CSS = `
.rc-live { position: relative; display: grid; place-items: center; background: #111; border-radius: 8px; overflow: hidden; min-height: 180px; }
.rc-live video { display: block; width: 100%; max-height: 480px; object-fit: contain; background: #111; }
.rc-live video.is-mirrored { transform: scaleX(-1); }
.rc-badge { position: absolute; top: 10px; left: 10px; display: inline-flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 6px; background: rgba(0,0,0,0.65); color: #fff; font: 600 13px/1 var(--mono); letter-spacing: 0.04em; }
.rc-dot { width: 10px; height: 10px; border-radius: 50%; background: #e5484d; }
.rc-badge[data-state='paused'] .rc-dot { background: #f2a516; }
.rc-time { font: 700 clamp(40px, 10vw, 64px)/1 var(--mono); letter-spacing: -0.03em; text-align: center; }
.rc-panel[data-state='recording'] .rc-time { color: var(--err); }
.rc-play video { display: block; width: 100%; max-height: 420px; background: #000; border-radius: 8px; }
.rc-opts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: 12px 16px; align-items: end; }
`;

export const recorderMime = (): VideoMime | null =>
  typeof MediaRecorder === 'undefined' ? null : pickVideoMime((t) => MediaRecorder.isTypeSupported(t));

export interface Recording { blob: Blob; type: string; ms: number }

/** Start MediaRecorder on a stream. Resolves `done` when it stops (by stop() or because the tracks ended). */
export function startRecording(stream: MediaStream, choice: VideoMime | null, onTick: (ms: number, state: 'recording' | 'paused') => void) {
  const rec = new MediaRecorder(stream, choice ? { mimeType: choice.mime } : undefined);
  const chunks: Blob[] = [];
  let acc = 0;
  let since: number | null = performance.now();
  let timer = 0;
  const done = new Promise<Recording>((resolve, reject) => {
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      clearInterval(timer);
      if (since !== null) acc += performance.now() - since;
      since = null;
      const type = (rec.mimeType || choice?.mime || 'video/webm').split(';')[0];
      resolve({ blob: new Blob(chunks, { type }), type, ms: acc });
    };
    rec.onerror = () => { clearInterval(timer); reject(new Error('The recording stopped because of an error in the browser. Try again.')); };
  });
  rec.start(1000);
  timer = window.setInterval(() => onTick(elapsedMs(acc, since, performance.now()), rec.state === 'paused' ? 'paused' : 'recording'), 250);
  onTick(0, 'recording');
  return {
    done,
    get state() { return rec.state; },
    pause() { if (rec.state === 'recording') { rec.pause(); acc += performance.now() - (since ?? performance.now()); since = null; onTick(acc, 'paused'); } },
    resume() { if (rec.state === 'paused') { rec.resume(); since = performance.now(); onTick(acc, 'recording'); } },
    stop() { if (rec.state !== 'inactive') rec.stop(); },
  };
}

/** Copy the recording into a fresh container so players see its length and can seek. Falls back to the raw file. */
export async function finalize(r: Recording, stem: string): Promise<{ file: File; info: JobResult['info'] }> {
  const ext = extForType(r.type);
  const name = `${stem}.${ext}`;
  const raw = new File([r.blob], name, { type: r.type });
  try {
    const res = await runMedia<JobResult>({ kind: 'remux', file: raw, name });
    const o = res.files[0];
    return { file: new File([o.blob], name, { type: o.mime || r.type }), info: res.info };
  } catch {
    return { file: raw, info: null };
  }
}

/** A playback element for a finished recording. Returns it and a cleanup. */
export function playback(file: File, label: string): { el: HTMLElement; release(): void } {
  const url = URL.createObjectURL(file);
  const v = h('video', { src: url, controls: true, playsInline: true, preload: 'metadata', 'aria-label': label }) as HTMLVideoElement;
  return { el: h('div', { class: 'rc-play' }, v), release: () => URL.revokeObjectURL(url) };
}

/** Timer text and badge state. */
export function timerUi() {
  const time = h('div', { class: 'rc-time', role: 'timer', 'aria-live': 'off', 'data-rec-time': '' }, '0:00');
  const badge = h('span', { class: 'rc-badge', hidden: true, 'aria-hidden': 'true' }, h('span', { class: 'rc-dot' }), h('span', null, 'REC'));
  return {
    time, badge,
    set(ms: number, state: 'idle' | 'recording' | 'paused') {
      time.textContent = clock(ms);
      badge.hidden = state === 'idle';
      badge.dataset.state = state;
      (badge.lastChild as HTMLElement).textContent = state === 'paused' ? 'PAUSED' : `REC ${clock(ms)}`;
    },
  };
}

/** Stop every track of the given streams. */
export const stopStreams = (...streams: (MediaStream | null | undefined)[]) => streams.forEach((s) => s?.getTracks().forEach((t) => t.stop()));
