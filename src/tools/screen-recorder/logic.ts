/** Recorder helpers shared by the screen and webcam recorders: container choice, support checks, names. Pure, unit tested. */

export interface VideoMime { mime: string; ext: 'mp4' | 'webm'; label: string }

/** MediaRecorder types in order of preference: MP4 (plays everywhere) first, then WebM. */
export const VIDEO_TYPES: VideoMime[] = [
  { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4', label: 'MP4 (H.264, AAC)' },
  { mime: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4', label: 'MP4 (H.264, AAC)' },
  { mime: 'video/mp4', ext: 'mp4', label: 'MP4' },
  { mime: 'video/webm;codecs=vp9,opus', ext: 'webm', label: 'WebM (VP9, Opus)' },
  { mime: 'video/webm;codecs=vp8,opus', ext: 'webm', label: 'WebM (VP8, Opus)' },
  { mime: 'video/webm', ext: 'webm', label: 'WebM' },
];

/** The first type this browser records, or null when MediaRecorder supports none of them. */
export function pickVideoMime(isSupported: (t: string) => boolean): VideoMime | null {
  for (const t of VIDEO_TYPES) {
    try { if (isSupported(t.mime)) return t; } catch { /* keep looking */ }
  }
  return null;
}

/** Container of a recorded blob type ("video/webm;codecs=vp9" is webm). */
export const extForType = (type: string): 'mp4' | 'webm' => (/mp4|quicktime/i.test(type) ? 'mp4' : 'webm');

export type Support = 'ok' | 'insecure' | 'no-api' | 'no-recorder';

/** Whether this page can capture: needs a secure page, the capture API and MediaRecorder. */
export function captureSupport(env: { secure: boolean; api: boolean; recorder: boolean }): Support {
  if (!env.secure) return 'insecure';
  if (!env.api) return 'no-api';
  if (!env.recorder) return 'no-recorder';
  return 'ok';
}

/** "screen-recording-2026-12-04-14-05-09.webm" (no extension when `ext` is empty). */
export function recordingName(prefix: string, d: Date, ext = ''): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const base = `${prefix}-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
  return ext ? `${base}.${ext}` : base;
}

/** Timer text: m:ss under an hour, h:mm:ss after. */
export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Elapsed recording time across pauses. `runningSince` is null while paused. */
export function elapsedMs(accumulated: number, runningSince: number | null, now: number): number {
  return accumulated + (runningSince === null ? 0 : Math.max(0, now - runningSince));
}

/** How the sound sources combine into the one audio track MediaRecorder records. */
export function audioPlan(mic: boolean, system: boolean): 'none' | 'mic' | 'system' | 'mix' {
  if (mic && system) return 'mix';
  if (mic) return 'mic';
  if (system) return 'system';
  return 'none';
}
