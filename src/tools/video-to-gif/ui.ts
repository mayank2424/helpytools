import type { ToolContext } from '../../kit/types';
import { h, field, segmented, button, debounce } from '../../kit/dom';
import { isAbort } from '../../kit/job';
import { CSS, runMedia, progressEta, errorText, formatBytes, formatDuration } from '../convert-video/common';
import { EDITOR_CSS, singleVideo, timeline, thumbnails, followVideo, type Loaded } from '../convert-video/editor';
import { formatTimecode, even, type Segment } from '../convert-video/logic';
import type { JobResult, GifJob } from '../convert-video/jobs';
import { gifRepeat } from './logic';

/** PRESET keys: `format` (gif or webp; webp falls back to GIF where the browser cannot encode WebP). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  let loaded: Loaded | null = null;
  let seg: Segment = [0, 1];
  let fps = 15;
  let width = '480';
  let loop = 'forever';
  let colors = 256;
  let format: 'gif' | 'webp' = 'gif';
  const wantWebp = ctx.preset.format === 'webp';
  let tl: ReturnType<typeof timeline> | null = null;
  let unfollow: (() => void) | null = null;
  let estCtrl: AbortController | null = null;
  let lastEstimate = 0;
  const tlSlot = h('div');
  const est = h('p', { class: 'notice', 'aria-live': 'polite', 'data-gif-estimate': '' }, 'Estimating size');
  const fmtSlot = h('div');
  const editor = h('div', { class: 'stack', hidden: true });
  const prog = progressEta();
  let ctrl: AbortController | null = null;
  const go = button('Make GIF', () => run(), '', { disabled: true });
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });

  const outWidth = () => {
    const w = loaded?.info.width || 480;
    return even(width === 'orig' ? w : Math.min(w, Number(width)));
  };
  const job = (estimateOnly: boolean): GifJob => ({
    kind: 'gif', file: loaded!.file, start: seg[0], end: seg[1], fps, width: outWidth(),
    loop: gifRepeat(loop === 'forever' ? 'forever' : loop === 'once' ? 'once' : Number(loop) - 1), format, colors, estimateOnly,
  });

  const estimate = debounce(async () => {
    if (!loaded) return;
    estCtrl?.abort();
    estCtrl = new AbortController();
    est.textContent = 'Estimating size';
    try {
      const r = await runMedia<JobResult>(job(true), { signal: estCtrl.signal });
      lastEstimate = Number(r.extra?.estimate) || 0;
      const len = seg[1] - seg[0];
      est.textContent = `Estimated size: about ${formatBytes(lastEstimate)} (${r.extra?.frames} frames at ${r.extra?.width}x${r.extra?.height}, ${formatTimecode(len)}).${len > 20 ? ' Long GIFs get large; a short clip or a video may suit better.' : ''}`;
    } catch (e) { if (!isAbort(e)) est.textContent = errorText(e); }
  }, 350);

  const sv = singleVideo(ctx, {
    label: 'Drop a video',
    onLoad: (l) => {
      loaded = l;
      tl?.destroy(); unfollow?.();
      const d = l.info.duration;
      seg = [0, Math.min(d, 5)];
      tl = timeline({ duration: d, fps: l.info.fps || 30, segments: [seg], onChange: (s) => { seg = s[0]; estimate(); }, onSeek: (t) => { sv.video.currentTime = t; tl?.playhead(t); } });
      tlSlot.replaceChildren(tl.el);
      unfollow = followVideo(sv.video, (t) => tl?.playhead(t));
      thumbnails(l.file, d, 10).then((u) => tl?.setThumbs(u)).catch(() => undefined);
      editor.hidden = false; go.disabled = false;
      estimate();
    },
    onClear: () => { editor.hidden = true; go.disabled = true; },
  });

  async function run() {
    if (!loaded) return;
    ctx.reset(); ctx.error(null);
    ctrl = new AbortController(); cancel.hidden = false; go.disabled = true;
    prog.start('Building the palette');
    const t0 = performance.now();
    try {
      const r = await runMedia<JobResult>(job(false), { signal: ctrl.signal, onProgress: (p, lab) => prog.set(p, lab || 'Encoding') });
      const o = r.files[0];
      const out = new File([o.blob], o.name, { type: o.mime });
      ctx.emitResult({ files: [out], summary: `${o.name}: ${formatBytes(out.size)}, ${r.extra?.frames} frames at ${r.extra?.width}x${r.extra?.height}.${lastEstimate ? ` The estimate was about ${formatBytes(lastEstimate)}.` : ''}` });
      ctx.statement({
        title: format === 'gif' ? 'GIF statement' : 'Animated WebP statement',
        lines: [
          { label: 'Video', value: loaded.file.name.length > 28 ? `${loaded.file.name.slice(0, 25)}...` : loaded.file.name },
          { label: 'Range', value: `${formatTimecode(seg[0])} to ${formatTimecode(seg[1])}` },
          { label: 'Frames', value: `${r.extra?.frames} at ${fps} fps` },
          { label: 'Size', value: `${r.extra?.width}x${r.extra?.height}` },
          { label: 'Loop', value: loop === 'forever' ? 'forever' : loop === 'once' ? 'plays once' : `plays ${loop} times` },
          ...(format === 'gif' ? [{ label: 'Colours', value: String(colors) }] : []),
          { label: 'Estimate', value: lastEstimate ? formatBytes(lastEstimate) : 'n/a' },
          { label: 'Time', value: formatDuration(performance.now() - t0) },
        ],
        total: { label: 'OUTPUT', value: formatBytes(out.size) },
      });
    } catch (e) {
      if (!isAbort(e)) ctx.error(errorText(e));
    } finally { prog.hide(); cancel.hidden = true; go.disabled = !loaded; ctrl = null; }
  }

  const colorsField = field('Colours', segmented('Colours', [256, 128, 64].map((c) => ({ value: String(c), label: String(c) })), '256', (v) => { colors = Number(v); estimate(); }));
  editor.append(
    h('div', null, h('p', { class: 'label' }, 'Range'), tlSlot),
    fmtSlot,
    h('div', { class: 'grid-2' },
      field('Frame rate', segmented('Frame rate', [10, 15, 20, 25].map((f) => ({ value: String(f), label: `${f} fps` })), String(fps), (v) => { fps = Number(v); estimate(); })),
      field('Width', segmented('Width', [{ value: '320', label: '320' }, { value: '480', label: '480' }, { value: '640', label: '640' }, { value: 'orig', label: 'Original' }], width, (v) => { width = v; estimate(); }))),
    h('div', { class: 'grid-2' },
      field('Loop', segmented('Loop', [{ value: 'forever', label: 'Forever' }, { value: 'once', label: 'Once' }, { value: '3', label: '3 times' }], loop, (v) => { loop = v; estimate(); })),
      colorsField),
    est);
  root.classList.add('vt');
  root.append(h('style', null, CSS + EDITOR_CSS), sv.drop, sv.status, sv.notice, sv.wrap, editor, h('div', { class: 'row' }, go, cancel), prog.el);
  runMedia<boolean>({ kind: 'webp-support' }).then((webp) => {
    const opts = [{ value: 'gif', label: 'GIF' }, ...(webp ? [{ value: 'webp', label: 'Animated WebP' }] : [])];
    if (webp && wantWebp) { format = 'webp'; colorsField.hidden = true; go.textContent = 'Make WebP'; estimate(); }
    fmtSlot.replaceChildren(field('Format', segmented('Format', opts, format, (v) => {
      format = v as typeof format; colorsField.hidden = format !== 'gif'; go.textContent = format === 'gif' ? 'Make GIF' : 'Make WebP'; estimate();
    })), webp ? '' : h('p', { class: 'vt-muted', 'data-no-webp': '' }, "This browser can't encode WebP images, so only GIF is offered."));
  }).catch(() => undefined);
  return () => { tl?.destroy(); unfollow?.(); estCtrl?.abort(); };
}
