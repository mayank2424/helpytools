import type { ToolContext } from '../../kit/types';
import { h, field, segmented, button, input, announce } from '../../kit/dom';
import { isAbort } from '../../kit/job';
import { CSS, runMedia, progressEta, errorText, detectCaps, NO_WEBCODECS, formatBytes, formatDuration, methodText } from '../convert-video/common';
import { EDITOR_CSS, singleVideo, timeline, thumbnails, followVideo, type Loaded } from '../convert-video/editor';
import { parseTime, formatTimecode, normalizeSegments, invertSegments, totalLength, type Segment } from '../convert-video/logic';
import type { JobResult } from '../convert-video/jobs';
import { sizeChange } from '../../kit/format';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let loaded: Loaded | null = null;
  let tl: ReturnType<typeof timeline> | null = null;
  let mode: 'keep' | 'remove' = 'keep';
  let method: 'exact' | 'fast' = 'exact';
  let segs: Segment[] = [];
  let unfollow: (() => void) | null = null;
  let thumbCtrl: AbortController | null = null;
  let ok = true;
  const editor = h('div', { class: 'stack', hidden: true });
  const tlSlot = h('div');
  const rows = h('div', { class: 'stack' });
  const summary = h('p', { class: 'vt-muted', 'aria-live': 'polite', 'data-trim-summary': '' });
  const prog = progressEta();
  let ctrl: AbortController | null = null;
  const go = button('Trim', () => run(), '', { disabled: true });
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  const addBtn = button('Add a segment', () => addSegment(), 'ghost', { class: 'btn--sm' });
  const methodSeg = segmented('Cut method', [{ value: 'exact', label: 'Exact (re-encode)' }, { value: 'fast', label: 'Fast (no re-encode)' }], method, (v) => { method = v as typeof method; describe(); });

  const sv = singleVideo(ctx, {
    label: 'Drop a video to trim',
    onLoad: (l) => setup(l),
    onClear: () => { editor.hidden = true; go.disabled = true; },
  });

  function keepList(): Segment[] {
    if (!loaded) return [];
    const d = loaded.info.duration;
    return mode === 'keep' ? normalizeSegments(segs, d) : invertSegments(segs, d);
  }

  function describe() {
    if (!loaded) return;
    const keep = keepList();
    const len = totalLength(keep);
    const multi = keep.length > 1;
    summary.textContent = keep.length
      ? `Result: ${formatTimecode(len)} long, from ${keep.length} ${keep.length === 1 ? 'part' : 'parts'}.${multi && method === 'fast' ? ' Joining several parts always re-encodes, so Exact is used.' : ''}${method === 'fast' && !multi ? ' Fast mode may start a little earlier, at the nearest key frame.' : ''}`
      : 'Nothing would be left. Mark at least one part to keep.';
    go.disabled = !keep.length || !ok;
  }

  function paintRows() {
    rows.replaceChildren(...segs.map((s, i) => {
      const a = input({ value: formatTimecode(s[0]), 'aria-label': `Segment ${i + 1} start time`, inputmode: 'decimal' }) as HTMLInputElement;
      const b = input({ value: formatTimecode(s[1]), 'aria-label': `Segment ${i + 1} end time`, inputmode: 'decimal' }) as HTMLInputElement;
      const commit = (el: HTMLInputElement, edge: 0 | 1) => {
        const t = parseTime(el.value);
        if (t === null) { ctx.error(`"${el.value}" is not a time. Type seconds (12.5) or minutes and seconds (1:02.5).`); el.value = formatTimecode(segs[i][edge]); return; }
        ctx.error(null);
        tl?.setTime(i, edge, t);
      };
      a.addEventListener('change', () => commit(a, 0));
      b.addEventListener('change', () => commit(b, 1));
      return h('div', { class: 'seg-row', 'data-seg': String(i) },
        h('span', { class: 'label' }, `Segment ${i + 1}`),
        field('Start', a), field('End', b),
        button('Start at playhead', () => tl?.setTime(i, 0, sv.video.currentTime), 'ghost', { class: 'btn--sm' }),
        button('End at playhead', () => tl?.setTime(i, 1, sv.video.currentTime), 'ghost', { class: 'btn--sm' }),
        segs.length > 1 ? button('Remove', () => { segs.splice(i, 1); tl?.setSegments(segs); paintRows(); }, 'ghost', { class: 'btn--sm', 'aria-label': `Remove segment ${i + 1}` }) : null);
    }));
  }

  function addSegment() {
    if (!loaded || !tl) return;
    const d = loaded.info.duration;
    const gaps = invertSegments(segs, d, 0.2);
    if (!gaps.length) { announce('There is no free space for another segment.'); return; }
    const t = sv.video.currentTime;
    const gap = gaps.find(([a, b]) => t >= a && t < b) || gaps.reduce((m, g) => (g[1] - g[0] > m[1] - m[0] ? g : m));
    const start = t >= gap[0] && t < gap[1] ? t : gap[0];
    const end = Math.min(gap[1], start + Math.max(0.5, Math.min(3, (gap[1] - gap[0]) / 2)));
    segs = normalizeSegments([...segs, [start, end]], d, 0);
    tl.setSegments(segs);
    paintRows();
  }

  function setup(l: Loaded) {
    loaded = l;
    tl?.destroy(); unfollow?.(); thumbCtrl?.abort();
    const d = l.info.duration;
    segs = [[0, d]];
    tl = timeline({
      duration: d, fps: l.info.fps || 30, segments: segs,
      onChange: (s) => { segs = s; rows.querySelectorAll<HTMLElement>('[data-seg]').forEach((row, i) => {
        const [a, b] = row.querySelectorAll('input');
        if (a && segs[i]) { a.value = formatTimecode(segs[i][0]); b.value = formatTimecode(segs[i][1]); }
      }); describe(); },
      onSeek: (t) => { sv.video.currentTime = t; tl?.playhead(t); },
    });
    tl.setMode(mode === 'remove');
    tlSlot.replaceChildren(tl.el);
    unfollow = followVideo(sv.video, (t) => tl?.playhead(t));
    editor.hidden = false;
    paintRows(); describe();
    thumbCtrl = new AbortController();
    thumbnails(l.file, d, 10, thumbCtrl.signal).then((u) => tl?.setThumbs(u)).catch(() => undefined);
  }

  async function run() {
    if (!loaded) return;
    const keep = keepList();
    if (!keep.length) return;
    ctx.reset(); ctx.error(null);
    ctrl = new AbortController(); cancel.hidden = false; go.disabled = true;
    prog.start('Preparing');
    const t0 = performance.now();
    const file = loaded.file;
    const single = keep.length === 1;
    try {
      const r = await runMedia<JobResult>(single
        ? { kind: 'convert', file, out: 'same', suffix: '-trimmed', trim: { start: keep[0][0], end: keep[0][1] }, exact: method === 'exact' }
        : { kind: 'convert', file, out: 'same', suffix: '-trimmed', keep, video: { quality: 'high' } },
      { signal: ctrl.signal, onProgress: (p, lab) => prog.set(p, lab || 'Trimming') });
      const o = r.files[0];
      const out = new File([o.blob], o.name, { type: o.mime });
      ctx.emitResult({ files: [out], summary: `${o.name}: ${formatTimecode(r.info?.duration ?? totalLength(keep))} long, ${formatBytes(out.size)}.${r.notes.length ? ` ${r.notes.join(' ')}` : ''}` });
      ctx.statement({
        title: 'Trim statement',
        lines: [
          { label: 'File', value: file.name.length > 28 ? `${file.name.slice(0, 25)}...` : file.name },
          { label: 'Original', value: formatTimecode(loaded.info.duration) },
          { label: 'Kept', value: `${formatTimecode(r.info?.duration ?? totalLength(keep))} in ${keep.length} ${keep.length === 1 ? 'part' : 'parts'}` },
          { label: 'Method', value: methodText(r) },
          { label: 'Size', value: `${formatBytes(file.size)} to ${formatBytes(out.size)}` },
          { label: 'Time', value: formatDuration(performance.now() - t0) },
        ],
        total: { label: 'CUT', value: formatTimecode(Math.max(0, loaded.info.duration - (r.info?.duration ?? totalLength(keep)))) },
        note: `${sizeChange(file.size, out.size)} than the original.`.replace('same size than', 'the same size as'),
      });
    } catch (e) {
      if (!isAbort(e)) ctx.error(errorText(e));
    } finally { prog.hide(); cancel.hidden = true; ctrl = null; describe(); }
  }

  editor.append(
    field('Parts', segmented('Parts', [{ value: 'keep', label: 'Keep selected parts' }, { value: 'remove', label: 'Remove selected parts' }], mode, (v) => { mode = v as typeof mode; tl?.setMode(mode === 'remove'); describe(); })),
    h('div', null, h('p', { class: 'label', id: 'trim-tl-label' }, 'Timeline'), tlSlot),
    rows, h('div', { class: 'row' }, addBtn),
    field('Cut method', methodSeg, 'Exact cuts on the frame you pick. Fast copies without re-encoding and is lossless, but snaps to key frames.'),
    summary);
  root.classList.add('vt');
  root.append(h('style', null, CSS + EDITOR_CSS), sv.drop, sv.status, sv.notice, sv.wrap, editor, h('div', { class: 'row' }, go, cancel), prog.el);
  detectCaps().then((c) => { if (!c.webcodecs) { ok = false; ctx.error(NO_WEBCODECS); describe(); } });
  return () => { tl?.destroy(); unfollow?.(); thumbCtrl?.abort(); };
}
