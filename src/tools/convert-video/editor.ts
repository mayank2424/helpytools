/**
 * Shared editing widgets for single-video tools: a loader with preview and a keyboard-accessible timeline with
 * thumbnails and draggable in and out handles.
 */
import type { ToolContext } from '../../kit/types';
import { h, dropZone, objectUrlSlot } from '../../kit/dom';
import { VIDEO_ACCEPT, probeFile, runMedia, errorText, isLegacyName, legacyOffer } from './common';
import type { MediaInfo, JobResult } from './jobs';
import { formatTimecode, snapToFrame, type Segment } from './logic';

export const EDITOR_CSS = `
.vt .tl{position:relative;height:64px;border:1px solid var(--rule-strong);border-radius:8px;background:var(--paper-2);touch-action:none;user-select:none;-webkit-user-select:none;margin:6px 0 22px}
.vt .tl-strip{position:absolute;inset:0;display:flex;overflow:hidden;border-radius:7px;pointer-events:none}
.vt .tl-strip img{flex:1 1 0;min-width:0;height:100%;object-fit:cover;opacity:.85}
.vt .tl-seg{position:absolute;top:0;bottom:0;border:2px solid var(--amber);background:color-mix(in srgb,var(--amber) 16%,transparent);border-radius:6px;pointer-events:none}
.vt .tl.is-remove .tl-seg{background:repeating-linear-gradient(135deg,color-mix(in srgb,var(--err) 35%,transparent) 0 6px,transparent 6px 12px);border-color:var(--err)}
.vt .tl-h{position:absolute;top:-6px;bottom:-6px;width:44px;margin-left:-22px;cursor:ew-resize;background:transparent;border:0;padding:0;pointer-events:auto;z-index:2}
.vt .tl-h::after{content:'';position:absolute;left:17px;top:4px;bottom:4px;width:10px;border-radius:4px;background:var(--ink);box-shadow:0 0 0 2px var(--card)}
.vt .tl-h:focus-visible{outline:none}
.vt .tl-h:focus-visible::after{box-shadow:0 0 0 3px var(--amber)}
.vt .tl-play{position:absolute;top:-4px;bottom:-4px;width:2px;background:var(--err);pointer-events:none;z-index:1}
.vt .tl-time{position:absolute;bottom:-20px;font:500 11px/1 var(--mono);color:var(--muted);transform:translateX(-50%);white-space:nowrap;pointer-events:none}
.vt .seg-row{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:flex-end;padding:10px 12px;border:1px solid var(--rule);border-radius:8px;background:var(--card)}
.vt .seg-row .input{max-width:150px;font-family:var(--mono)}
`;

export interface Loaded { file: File; info: MediaInfo; url: string }

/**
 * Drop zone for one video, probe it, and show it in a <video>. Calls onLoad with the file and its info.
 */
export function singleVideo(ctx: ToolContext, opts: { label: string; onLoad(l: Loaded): void; onClear?(): void; accept?: string[] }) {
  const slot = objectUrlSlot();
  const notice = h('div');
  const video = h('video', { controls: true, playsInline: true, preload: 'auto', 'aria-label': 'Preview of the chosen video', class: 'vid-preview' }) as HTMLVideoElement;
  video.muted = true;
  const wrap = h('div', { class: 'preview vid-preview-wrap', style: 'position:relative', hidden: true }, video);
  let current: Loaded | null = null;
  const status = h('p', { class: 'vt-muted', role: 'status' });
  const load = async (file: File) => {
    ctx.reset(); ctx.error(null); notice.replaceChildren();
    status.textContent = `Reading ${file.name}`;
    try {
      const info = await probeFile(file);
      if (!info.width) throw new Error(`${file.name} has no video track. It looks like an audio file.`);
      const url = slot(file);
      video.src = url;
      wrap.hidden = false;
      current = { file, info, url };
      status.textContent = `${file.name}: ${info.width}x${info.height}, ${formatTimecode(info.duration)}.`;
      opts.onLoad(current);
    } catch (e) {
      status.textContent = '';
      ctx.error(errorText(e));
      if (isLegacyName(file.name)) notice.replaceChildren(legacyOffer(file));
      opts.onClear?.();
    }
  };
  const drop = dropZone({
    accept: opts.accept || VIDEO_ACCEPT, multiple: false, label: opts.label,
    onFiles: (f) => load(f[0]),
    onReject: (bad) => {
      ctx.error(`${bad[0].name} is not a video this tool opens. It takes MP4, MOV, WebM and MKV files.`);
      if (isLegacyName(bad[0].name)) notice.replaceChildren(legacyOffer(bad[0]));
    },
  });
  if (ctx.initialFiles[0]) queueMicrotask(() => load(ctx.initialFiles[0]));
  return { drop, wrap, video, status, notice, get: () => current };
}

/** Thumbnails along the timeline (JPEG blobs from the worker), shown as decorative images. */
export async function thumbnails(file: File, duration: number, count: number, signal?: AbortSignal): Promise<string[]> {
  const times = Array.from({ length: count }, (_, i) => ((i + 0.5) * duration) / count);
  const r = await runMedia<JobResult>({ kind: 'frames', file, times, format: 'jpeg', quality: 0.6, width: 160 }, { signal });
  return r.files.map((f) => URL.createObjectURL(f.blob));
}

export interface TimelineOpts {
  duration: number;
  fps: number;
  segments: Segment[];
  minLen?: number;
  onChange(segs: Segment[]): void;
  onSeek(t: number): void;
}

/**
 * Timeline with thumbnails and one or more segments. Each segment has a start and end handle that can be dragged
 * or moved with the keyboard (arrow = one frame, Shift + arrow = one second, Home and End jump to the limits).
 */
export function timeline(opts: TimelineOpts) {
  const { duration } = opts;
  const fps = opts.fps || 30;
  const minLen = opts.minLen ?? Math.max(1 / fps, 0.05);
  let segs: Segment[] = opts.segments.map((s) => [s[0], s[1]]);
  const strip = h('div', { class: 'tl-strip', 'aria-hidden': 'true' });
  const play = h('div', { class: 'tl-play', 'aria-hidden': 'true' });
  const el = h('div', { class: 'tl', 'data-timeline': '' }, strip, play);
  const pct = (t: number) => `${(t / duration) * 100}%`;
  let urls: string[] = [];

  const limits = (i: number, edge: 0 | 1): [number, number] => {
    const [s, e] = segs[i];
    if (edge === 0) return [i > 0 ? segs[i - 1][1] : 0, e - minLen];
    return [s + minLen, i < segs.length - 1 ? segs[i + 1][0] : duration];
  };

  function set(i: number, edge: 0 | 1, t: number, seek = true) {
    const [lo, hi] = limits(i, edge);
    const v = Math.min(hi, Math.max(lo, snapToFrame(t, fps)));
    segs[i][edge] = Math.min(duration, Math.max(0, v));
    paint();
    if (seek) opts.onSeek(segs[i][edge]);
    opts.onChange(segs.map((s) => [s[0], s[1]]));
  }

  let nodes: HTMLElement[] = [];
  function build() {
    nodes.forEach((n) => n.remove());
    nodes = [];
    segs.forEach((_, i) => {
      const seg = h('div', { class: 'tl-seg' });
      const handles = ([0, 1] as const).map((edge) => {
        const b = h('button', {
          type: 'button', class: 'tl-h', role: 'slider', 'aria-valuemin': '0', 'aria-valuemax': String(Math.round(duration * 1000) / 1000),
          'aria-label': `${segs.length > 1 ? `Segment ${i + 1} ` : ''}${edge ? 'end' : 'start'}`, dataset: { i: String(i), edge: String(edge) },
        });
        b.addEventListener('keydown', (e) => {
          const step = e.shiftKey ? 1 : 1 / fps;
          const cur = segs[i][edge];
          let t: number | null = null;
          if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') t = cur - step;
          else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') t = cur + step;
          else if (e.key === 'PageDown') t = cur - 5;
          else if (e.key === 'PageUp') t = cur + 5;
          else if (e.key === 'Home') t = limits(i, edge)[0];
          else if (e.key === 'End') t = limits(i, edge)[1];
          if (t === null) return;
          e.preventDefault();
          set(i, edge, t);
        });
        b.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          b.focus();
          b.setPointerCapture(e.pointerId);
          const move = (ev: PointerEvent) => {
            const r = el.getBoundingClientRect();
            set(i, edge, ((ev.clientX - r.left) / r.width) * duration);
          };
          const up = () => { b.removeEventListener('pointermove', move); b.removeEventListener('pointerup', up); b.removeEventListener('pointercancel', up); };
          b.addEventListener('pointermove', move);
          b.addEventListener('pointerup', up);
          b.addEventListener('pointercancel', up);
        });
        return b;
      });
      const labels = [h('span', { class: 'tl-time', 'aria-hidden': 'true' }), h('span', { class: 'tl-time', 'aria-hidden': 'true' })];
      nodes.push(seg, ...handles, ...labels);
      el.append(seg, ...handles, ...labels);
    });
    paint();
  }

  function paint() {
    segs.forEach((s, i) => {
      const [seg, a, b, la, lb] = nodes.slice(i * 5, i * 5 + 5);
      seg.style.left = pct(s[0]);
      seg.style.width = pct(s[1] - s[0]);
      a.style.left = pct(s[0]);
      b.style.left = pct(s[1]);
      for (const [hnd, t] of [[a, s[0]], [b, s[1]]] as const) {
        hnd.setAttribute('aria-valuenow', String(Math.round(t * 1000) / 1000));
        hnd.setAttribute('aria-valuetext', formatTimecode(t));
      }
      la.style.left = pct(s[0]);
      la.textContent = formatTimecode(s[0]);
      lb.style.left = pct(s[1]);
      lb.textContent = formatTimecode(s[1]);
      lb.style.display = segs.length > 2 ? 'none' : '';
      la.style.display = segs.length > 2 ? 'none' : '';
    });
  }

  // Click on the strip (not a handle) to seek.
  el.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).classList.contains('tl-h')) return;
    const r = el.getBoundingClientRect();
    opts.onSeek(Math.max(0, Math.min(duration, ((e.clientX - r.left) / r.width) * duration)));
  });

  build();
  return {
    el,
    get: () => segs.map((s) => [s[0], s[1]] as Segment),
    setSegments(next: Segment[]) { segs = next.map((s) => [s[0], s[1]]); build(); opts.onChange(this.get()); },
    setTime(i: number, edge: 0 | 1, t: number) { set(i, edge, t, true); },
    playhead(t: number) { play.style.left = pct(Math.min(duration, Math.max(0, t))); },
    setMode(remove: boolean) { el.classList.toggle('is-remove', remove); },
    setThumbs(list: string[]) {
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls = list;
      strip.replaceChildren(...list.map((u) => h('img', { src: u, alt: '' })));
    },
    destroy() { urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; },
  };
}

/** Keep the playhead in sync with a <video> while it plays or seeks. */
export function followVideo(video: HTMLVideoElement, onTime: (t: number) => void): () => void {
  let raf = 0;
  const tick = () => { onTime(video.currentTime); if (!video.paused) raf = requestAnimationFrame(tick); };
  const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); };
  video.addEventListener('play', on);
  video.addEventListener('seeked', on);
  video.addEventListener('timeupdate', on);
  return () => { cancelAnimationFrame(raf); video.removeEventListener('play', on); video.removeEventListener('seeked', on); video.removeEventListener('timeupdate', on); };
}
