/**
 * Page-side pieces shared by the video tools: codec detection, the media worker, progress with time left,
 * previews and a batch scaffold. Imports only the kit; mediabunny lives in media-worker.ts.
 */
import type { ToolContext, StatementLine } from '../../kit/types';
import { h, dropZone, fileList, button, progress, announce, objectUrlSlot } from '../../kit/dom';
import { runJob, isAbort } from '../../kit/job';
import { formatBytes, formatDuration, sizeChange, plural } from '../../kit/format';
import type { MediaJob, MediaInfo, JobResult, VCodec } from './jobs';
import { etaSeconds, formatEta, codecLabel, dims, formatTimecode } from './logic';

export const VIDEO_ACCEPT = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska', '.mp4', '.m4v', '.mov', '.webm', '.mkv'];

/* ---------------------------------------------------------------- caps */

export interface Caps {
  webcodecs: boolean;
  video: Record<VCodec, boolean>;
  audio: { aac: boolean; opus: boolean };
}

let capsPromise: Promise<Caps> | null = null;

/** What this browser can encode, checked with WebCodecs' own isConfigSupported. */
export function detectCaps(): Promise<Caps> {
  capsPromise ??= (async () => {
    const VE = (globalThis as { VideoEncoder?: typeof VideoEncoder }).VideoEncoder;
    const AE = (globalThis as { AudioEncoder?: typeof AudioEncoder }).AudioEncoder;
    const none: Caps = { webcodecs: false, video: { avc: false, hevc: false, vp9: false, av1: false, vp8: false }, audio: { aac: false, opus: false } };
    if (!VE) return none;
    const v = async (codec: string) => {
      try { return !!(await VE.isConfigSupported({ codec, width: 1280, height: 720, bitrate: 2_000_000, framerate: 30 })).supported; } catch { return false; }
    };
    const a = async (codec: string) => {
      if (!AE) return false;
      try { return !!(await AE.isConfigSupported({ codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 128_000 })).supported; } catch { return false; }
    };
    const [avc, hevc, vp9, av1, vp8, aac, opus] = await Promise.all([
      v('avc1.4d401f'), v('hvc1.1.6.L93.B0'), v('vp09.00.31.08'), v('av01.0.05M.08'), v('vp8'), a('mp4a.40.2'), a('opus'),
    ]);
    return { webcodecs: true, video: { avc, hevc, vp9, av1, vp8 }, audio: { aac, opus } };
  })();
  return capsPromise;
}

export const NO_WEBCODECS = "This tool needs WebCodecs, the browser's built-in video encoder, and this browser doesn't have it. Update your browser to a recent version and try again.";

/** A notice listing outputs that this browser can't make, or null when everything is available. */
export function missingNotice(missing: string[]): HTMLElement | null {
  if (!missing.length) return null;
  return h('p', { class: 'notice', 'data-missing-codecs': '' }, `This browser can't encode ${missing.join(' or ')} video, so ${missing.length === 1 ? 'that option is' : 'those options are'} turned off. Everything else still works here.`);
}

/* ------------------------------------------------------------- worker */

export const mediaWorker = () => new Worker(new URL('./media-worker.ts', import.meta.url), { type: 'module' });

export function runMedia<T = JobResult>(job: MediaJob, opts: { signal?: AbortSignal; onProgress?(p: number, label?: string): void } = {}): Promise<T> {
  return runJob<T>(mediaWorker, job, opts);
}

/** Probe a file in the worker (container, tracks, codecs, size, duration). */
export const probeFile = (file: File, deep = false, signal?: AbortSignal) => runMedia<MediaInfo>({ kind: 'probe', file, deep }, { signal });

/* ----------------------------------------------------------- progress */

/** The kit progress bar plus "about N s left". */
export function progressEta() {
  const p = progress();
  let t0 = 0;
  return {
    el: p.el,
    start(label = 'Starting') { t0 = performance.now(); p.busy(label); },
    set(v: number, label = 'Working') {
      const eta = formatEta(etaSeconds(performance.now() - t0, v));
      p.set(v, eta ? `${label}, ${eta}` : label);
    },
    busy: p.busy,
    hide: p.hide,
    elapsed: () => performance.now() - t0,
  };
}

/* ------------------------------------------------------------ preview */

/** A labelled <video> preview whose object URL is revoked when replaced. */
export function videoPreview(label: string) {
  const slot = objectUrlSlot();
  const video = h('video', { controls: true, playsInline: true, preload: 'metadata', 'aria-label': label, class: 'vid-preview' }) as HTMLVideoElement;
  video.muted = true;
  const wrap = h('div', { class: 'preview vid-preview-wrap', hidden: true }, video);
  return {
    el: wrap,
    video,
    show(file: Blob | null) {
      video.src = slot(file);
      wrap.hidden = !file;
      if (!file) video.removeAttribute('src');
    },
  };
}

/* ------------------------------------------------------------- errors */

export function errorText(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  return msg || 'Something went wrong. Please try again.';
}

/** "photo.avi is a legacy format" errors get a button that hands the file to Convert legacy video. */
export function legacyOffer(file: File): HTMLElement {
  return h('p', { class: 'row' }, h('a', {
    class: 'btn btn--ghost btn--sm', href: '/convert-legacy-video', onclick: async (e: MouseEvent) => {
      e.preventDefault();
      try {
        const { trayAdd, setHandoff } = await import('../../kit/tray');
        const items = await trayAdd([file], 'convert-video');
        setHandoff(items.map((i) => i.id));
      } catch { /* the page still opens */ }
      location.href = '/convert-legacy-video';
    },
  }, `Open ${file.name} in Convert legacy video`));
}

export const isLegacyName = (name: string) => /\.(avi|wmv|flv|mpe?g|m2v|vob|asf|rm|rmvb|divx|ogv|3g2|f4v|mts|m2ts|ts)$/i.test(name);

/* ---------------------------------------------------------- statement */

export function infoLine(i: MediaInfo | null | undefined): string {
  if (!i) return '';
  return [dims(i.width, i.height), codecLabel(i.vcodec), formatTimecode(i.duration)].join(' · ');
}

export function methodText(r: JobResult): string {
  const v = r.video === 'none' ? '' : r.video === 'rotation flag' ? 'rotation flag set' : `video ${r.video}`;
  const a = r.audio === 'none' ? '' : `sound ${r.audio}`;
  return [v, a].filter(Boolean).join(', ') || 'done';
}

/** Statement lines for a single converted file. */
export function fileLines(src: File, r: JobResult, ms: number): StatementLine[] {
  const out = r.files[0];
  const lines: StatementLine[] = [{ label: 'File', value: src.name.length > 28 ? `${src.name.slice(0, 25)}...` : src.name }];
  const src0 = r.input || r.info;
  if (src0) {
    lines.push({ label: 'Duration', value: formatTimecode(r.info?.duration ?? src0.duration) });
    const outHasVideo = r.info ? !!r.info.width : true;
    if (src0.width && outHasVideo) lines.push({ label: 'Resolution', value: r.input && r.info && r.info.width && (r.info.width !== r.input.width || r.info.height !== r.input.height) ? `${dims(r.input.width, r.input.height)} to ${dims(r.info.width, r.info.height)}` : dims(src0.width, src0.height) });
    const vin = r.input ? codecLabel(r.input.vcodec) : null;
    const vout = r.info?.vcodec ? codecLabel(r.info.vcodec) : null;
    if (vout) lines.push({ label: 'Video codec', value: !vin || vin === vout ? vout : `${vin} to ${vout}` });
    if (r.input) {
      const ain = r.input.acodec ? codecLabel(r.input.acodec) : 'none';
      const aout = r.info ? (r.info.acodec ? codecLabel(r.info.acodec) : 'none') : null;
      if (aout !== null) lines.push({ label: 'Sound', value: ain === aout ? ain : `${ain} to ${aout}` });
    }
  }
  lines.push({ label: 'Method', value: methodText(r) });
  if (out) lines.push({ label: 'Size', value: `${formatBytes(src.size)} to ${formatBytes(out.blob.size)}` });
  lines.push({ label: 'Time', value: formatDuration(ms) });
  return lines;
}

export function sizeTotal(before: number, after: number): StatementLine {
  return after < before ? { label: 'SAVED', value: formatBytes(before - after) } : { label: 'OUTPUT', value: formatBytes(after) };
}

/* -------------------------------------------------------------- batch */

export interface BatchConfig {
  dropLabel: string;
  dropHint?: string;
  accept?: string[];
  multiple?: boolean;
  /** Settings shown under the file list. */
  options?: HTMLElement | null;
  runLabel: string;
  title: string;
  /** Show a preview of the first chosen file. */
  preview?: boolean;
  /** Called when files change (for tools that read the video size first). */
  onFiles?(files: File[]): void;
  /** Build the worker job for one file; throw an Error with a plain sentence to stop. */
  job(file: File): MediaJob | Promise<MediaJob>;
  /** Extra notes for the result summary (e.g. "larger than the original"). */
  check?(src: File, r: JobResult): string | null;
  /** Statement note. */
  note?: string | ((results: { src: File; r: JobResult }[]) => string | undefined);
  /** Set to false to disable the run button (e.g. unsupported browser). */
  ready?(): boolean;
}

export const CSS = `
.vt .vid-preview-wrap{background:var(--paper-2)}
.vt .vid-preview{width:100%;max-width:100%;max-height:420px;background:#000;display:block}
.vt .vt-opts{display:flex;flex-direction:column;gap:16px}
.vt .vt-muted{font-size:13px;color:var(--muted)}
.vt .vt-chips{display:flex;flex-wrap:wrap;gap:8px}
.vt .vt-num{max-width:140px}
.vt .vt-kv{margin:0}
.vt .vt-results video{width:100%;max-height:360px;background:#000;border-radius:8px}
`;

/**
 * Drop files, set options, run each through the media worker with progress, time left and Cancel, then publish
 * the files and a statement. Used by the tools that are "one file in, one file out".
 */
export function batchTool(root: HTMLElement, ctx: ToolContext, cfg: BatchConfig) {
  let files: File[] = [];
  const listSlot = h('div');
  const prog = progressEta();
  const notice = h('div', { class: 'stack' });
  const preview = videoPreview('Preview of the chosen video');
  const resultPreview = videoPreview('Preview of the result');
  let ctrl: AbortController | null = null;
  const go = button(cfg.runLabel, () => run(), '', { disabled: true });
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  const accept = cfg.accept || VIDEO_ACCEPT;
  const drop = dropZone({
    accept, multiple: cfg.multiple ?? true, label: cfg.dropLabel, hint: cfg.dropHint || 'or click to choose. Nothing is uploaded.',
    onFiles: (f) => { files = cfg.multiple === false ? f.slice(0, 1) : [...files, ...f]; ctx.error(null); notice.replaceChildren(); paint(); },
    onReject: (bad) => {
      ctx.error(`${bad[0].name} is not a file this tool opens. It takes ${accept.filter((a) => a.startsWith('.')).join(', ')} files.`);
      if (isLegacyName(bad[0].name)) notice.replaceChildren(legacyOffer(bad[0]));
    },
  });
  const paint = () => {
    listSlot.replaceChildren(files.length ? fileList(files, (i) => { files.splice(i, 1); paint(); }) : '');
    go.disabled = !files.length || (cfg.ready ? !cfg.ready() : false);
    if (cfg.preview !== false) preview.show(files[0] || null);
    cfg.onFiles?.(files);
  };

  async function run() {
    if (!files.length) return;
    ctx.reset(); ctx.error(null); notice.replaceChildren(); resultPreview.show(null);
    ctrl = new AbortController();
    cancel.hidden = false; go.disabled = true;
    prog.start('Preparing');
    const t0 = performance.now();
    const done: { src: File; r: JobResult; ms: number }[] = [];
    const warnings: string[] = [];
    try {
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const job = await cfg.job(f);
        const t1 = performance.now();
        const label = files.length > 1 ? `File ${i + 1} of ${files.length}` : 'Working';
        const r = await runMedia<JobResult>(job, { signal: ctrl.signal, onProgress: (p, l) => prog.set((i + Math.min(1, p)) / files.length, l || label) });
        done.push({ src: f, r, ms: performance.now() - t1 });
        const w = cfg.check?.(f, r);
        if (w) warnings.push(w);
        warnings.push(...r.notes);
      }
      const outs = done.flatMap(({ r }) => r.files.map((o) => new File([o.blob], o.name, { type: o.mime })));
      const before = done.reduce((n, d) => n + d.src.size, 0);
      const after = outs.reduce((n, f) => n + f.size, 0);
      const summary = done.length === 1
        ? `${outs[0].name}: ${formatBytes(after)}${before ? `, ${sizeChange(before, after)} than the original` : ''}.`
        : `${plural(outs.length, 'file')}, ${formatBytes(before)} to ${formatBytes(after)}.`;
      ctx.emitResult({ files: outs, summary: [summary.replace('same size than the original', 'the same size as the original'), ...warnings].join(' ') });
      if (warnings.length) notice.replaceChildren(...warnings.map((w) => h('p', { class: 'notice', 'data-video-note': '' }, w)));
      if (done.length === 1 && outs[0] && /^video\//.test(outs[0].type)) resultPreview.show(outs[0]);
      const note = typeof cfg.note === 'function' ? cfg.note(done) : cfg.note;
      ctx.statement(done.length === 1
        ? { title: cfg.title, lines: fileLines(done[0].src, done[0].r, done[0].ms), total: sizeTotal(before, after), note }
        : {
          title: cfg.title,
          lines: [...done.slice(0, 8).map(({ src, r }) => ({ label: src.name.length > 22 ? `${src.name.slice(0, 19)}...` : src.name, value: `${formatBytes(src.size)} to ${formatBytes(r.files[0]?.blob.size || 0)}` })),
            ...(done.length > 8 ? [{ label: 'More files', value: String(done.length - 8) }] : []),
            { label: 'Time', value: formatDuration(performance.now() - t0) }],
          total: sizeTotal(before, after), note,
        });
    } catch (e) {
      if (!isAbort(e)) {
        ctx.error(errorText(e));
        const f = files.find((x) => errorText(e).includes(x.name));
        if (f && /Convert legacy video/.test(errorText(e))) notice.replaceChildren(legacyOffer(f));
      } else announce('Cancelled.');
    } finally {
      prog.hide(); cancel.hidden = true; go.disabled = !files.length || (cfg.ready ? !cfg.ready() : false); ctrl = null;
    }
  }

  root.classList.add('vt');
  root.append(h('style', null, CSS), drop, listSlot, preview.el, cfg.options || '', h('div', { class: 'row' }, go, cancel), prog.el, notice, h('div', { class: 'vt-results' }, resultPreview.el));
  if (ctx.initialFiles.length) { files = ctx.initialFiles.filter((f) => accept.some((a) => a.startsWith('.') ? f.name.toLowerCase().endsWith(a) : a.endsWith('/*') ? f.type.startsWith(a.slice(0, -1)) : f.type === a)); paint(); }
  return { refresh: paint, files: () => files, run };
}

/** Quality level choices shared by several tools. */
export const QUALITY_OPTIONS = [
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Small file' },
];

export { formatBytes, formatDuration, codecLabel, dims, formatTimecode };
