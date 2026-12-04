import type { ToolContext } from '../../kit/types';
import { h, field, segmented, button, dropZone, announce } from '../../kit/dom';
import { isAbort } from '../../kit/job';
import { formatBytes, formatDuration } from '../../kit/format';
import {
  CSS as VT_CSS, VIDEO_ACCEPT, runMedia, probeFile, progressEta, errorText, detectCaps, NO_WEBCODECS, videoPreview,
  QUALITY_OPTIONS, isLegacyName, legacyOffer, methodText, type Caps,
} from '../convert-video/common';
import { formatTimecode } from '../convert-video/logic';
import type { JobResult, MediaInfo, MergeJob, Level } from '../convert-video/jobs';
import { sortable, moveItem } from '../merge-pdf/shared/sortable';
import { plannedSize, largest, fitSummary, fitFor, type SizeChoice } from './logic';

interface Clip { key: string; file: File; info: MediaInfo }

const CSS = `
.mv-list { list-style: none; margin: 0; padding: 0; border: 1px solid var(--rule); border-radius: 8px; background: var(--card); }
.mv-item { display: flex; align-items: center; gap: 8px; min-height: 56px; padding: 6px 8px; border-bottom: 1px solid var(--rule); background: var(--card); }
.mv-item:last-child { border-bottom: 0; }
.mv-item.is-dragging { opacity: 0.6; }
.mv-grip { all: unset; display: flex; align-items: center; gap: 10px; flex: 1; min-width: 0; min-height: 44px; cursor: grab; border-radius: 4px; touch-action: none; }
.mv-grip:focus-visible { outline: 2px solid var(--focus, var(--amber)); outline-offset: 2px; }
.mv-n { font: 600 12px/1 var(--mono); color: var(--muted); min-width: 2ch; }
.mv-text { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.mv-name { font-size: 14.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mv-meta { font: 400 12px/1.3 var(--mono); color: var(--muted); }
.mv-btns { display: flex; gap: 4px; flex: none; }
.mv-btns .btn { min-width: 44px; min-height: 44px; padding: 0 10px; }
`;

let seq = 0;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let clips: Clip[] = [];
  let caps: Caps | null = null;
  let sizeChoice: SizeChoice = 'largest';
  let out: 'mp4' | 'webm' = 'mp4';
  let quality: Level = 'high';
  let ctrl: AbortController | null = null;
  let loading = 0;
  const list = h('ul', { class: 'mv-list', 'aria-label': 'Clips in merge order', hidden: true });
  const help = h('p', { class: 'muted', style: 'font-size:14px', hidden: true }, 'Drag clips into order, or focus one and use the arrow keys.');
  const sizeSlot = h('div');
  const fmtSlot = h('div');
  const fitNote = h('p', { class: 'notice', hidden: true, 'data-fit-note': '' });
  const capsNote = h('div');
  const opts = h('div', { class: 'panel stack', hidden: true });
  const notice = h('div', { class: 'stack' });
  const prog = progressEta();
  const result = videoPreview('Preview of the merged video');
  const go = button('Merge videos', () => run(), '', { disabled: true });
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  const status = h('p', { class: 'vt-muted', role: 'status' });

  const drop = dropZone({
    accept: VIDEO_ACCEPT, multiple: true, label: 'Drop the clips to join', hint: 'Two or more MP4, MOV, WebM or MKV files. Nothing is uploaded.',
    onFiles: (f) => { ctx.error(null); notice.replaceChildren(); void add(f); },
    onReject: (bad) => {
      ctx.error(`${bad[0].name} is not a video this tool opens. It joins MP4, MOV, WebM and MKV files.`);
      if (isLegacyName(bad[0].name)) notice.replaceChildren(legacyOffer(bad[0]));
    },
  });

  async function add(files: File[]) {
    loading++; status.textContent = `Reading ${files.length === 1 ? files[0].name : `${files.length} clips`}`;
    go.disabled = true;
    const errors: string[] = [];
    for (const file of files) {
      try {
        const info = await probeFile(file);
        if (!info.width) { errors.push(`${file.name} has no video track.`); continue; }
        clips.push({ key: `c${++seq}`, file, info });
      } catch (e) { errors.push(errorText(e)); }
    }
    loading--; status.textContent = '';
    if (errors.length) ctx.error(errors.join(' '));
    paint();
  }

  const move = (key: string, by: number) => {
    const i = clips.findIndex((c) => c.key === key);
    if (i + by < 0 || i + by >= clips.length) return;
    clips = moveItem(clips, i, i + by); paint();
    announce(`${clips[i + by].file.name} moved to position ${i + by + 1}.`);
    list.querySelector<HTMLButtonElement>(`[data-key="${key}"] [data-${by < 0 ? 'up' : 'down'}]`)?.focus();
  };
  const remove = (key: string) => {
    const c = clips.find((x) => x.key === key);
    clips = clips.filter((x) => x.key !== key); paint();
    if (c) announce(`Removed ${c.file.name}.`);
  };

  const sizes = () => clips.map((c) => ({ w: c.info.width, h: c.info.height }));

  function paint() {
    list.replaceChildren(...clips.map((c, i) => h('li', { class: 'mv-item', dataset: { key: c.key } },
      h('button', { type: 'button', class: 'mv-grip', 'data-drag-handle': '', 'aria-label': `${c.file.name}, position ${i + 1}. Use the arrow keys to move it.` },
        h('span', { class: 'mv-n' }, String(i + 1)),
        h('span', { class: 'mv-text' }, h('span', { class: 'mv-name', title: c.file.name }, c.file.name),
          h('span', { class: 'mv-meta' }, `${c.info.width}x${c.info.height} · ${formatTimecode(c.info.duration)} · ${formatBytes(c.file.size)}${c.info.acodec ? '' : ' · no sound'}`))),
      h('span', { class: 'mv-btns' },
        button('↑', () => move(c.key, -1), 'ghost', { class: 'btn--sm', disabled: i === 0, 'aria-label': `Move ${c.file.name} up`, 'data-up': '' }),
        button('↓', () => move(c.key, 1), 'ghost', { class: 'btn--sm', disabled: i === clips.length - 1, 'aria-label': `Move ${c.file.name} down`, 'data-down': '' }),
        button('×', () => remove(c.key), 'ghost', { class: 'btn--sm', 'aria-label': `Remove ${c.file.name}` })))));
    list.hidden = !clips.length;
    help.hidden = clips.length < 2;
    opts.hidden = !clips.length;
    go.disabled = clips.length < 2 || !!ctrl || loading > 0 || (caps !== null && !caps.webcodecs);
    paintOptions();
  }

  function paintOptions() {
    if (!clips.length) return;
    const l = largest(sizes());
    const f = sizes()[0];
    sizeSlot.replaceChildren(field('Output size', segmented('Output size', [
      { value: 'largest', label: `Largest clip (${l.w}x${l.h})` },
      { value: 'first', label: `First clip (${f.w}x${f.h})` },
      { value: '1080', label: '1080p' },
      { value: '720', label: '720p' },
    ], sizeChoice, (v) => { sizeChoice = v as SizeChoice; paintFit(); })));
    paintFit();
  }
  function paintFit() {
    const o = plannedSize(sizes(), sizeChoice);
    const t = fitSummary(sizes(), o);
    const total = clips.reduce((n, c) => n + c.info.duration, 0);
    fitNote.hidden = false;
    fitNote.textContent = `${clips.length} clips, ${formatTimecode(total)} in total, into ${o.w}x${o.h}. ${t || 'Every clip already matches that size.'}`;
  }

  async function run() {
    if (clips.length < 2 || !caps) return;
    ctx.reset(); ctx.error(null); notice.replaceChildren(); result.show(null);
    const o = plannedSize(sizes(), sizeChoice);
    const l = largest(sizes());
    const custom = o.w !== plannedSize([l], 'first').w || o.h !== plannedSize([l], 'first').h;
    const job: MergeJob = {
      kind: 'merge', files: clips.map((c) => c.file), name: 'merged', out,
      width: custom ? o.w : undefined, height: custom ? o.h : undefined,
      videoCodec: out === 'mp4' ? 'avc' : 'vp9',
      audioCodec: out === 'mp4' ? (caps.audio.aac ? 'aac' : null) : (caps.audio.opus ? 'opus' : null),
      quality, mode: 'auto',
    };
    ctrl = new AbortController(); go.disabled = true; cancel.hidden = false;
    prog.start('Opening the clips');
    const t0 = performance.now();
    try {
      const r = await runMedia<JobResult>(job, { signal: ctrl.signal, onProgress: (p, lab) => prog.set(p, lab || 'Joining') });
      const o0 = r.files[0];
      const file = new File([o0.blob], o0.name, { type: o0.mime });
      const dur = r.info?.duration ?? 0;
      result.show(file);
      const summary = `${file.name}: ${formatTimecode(dur)}, ${r.info ? `${r.info.width}x${r.info.height}, ` : ''}${formatBytes(file.size)}.${r.video === 'copied' ? ' Joined without re-encoding.' : ''}`;
      ctx.emitResult({ files: [file], summary: [summary, ...r.notes].join(' ') });
      if (r.notes.length) notice.replaceChildren(...r.notes.map((n) => h('p', { class: 'notice', 'data-video-note': '' }, n)));
      ctx.statement({
        title: 'Merge statement',
        lines: [
          ...clips.slice(0, 8).map((c, i) => ({ label: `${i + 1}. ${c.file.name.length > 22 ? `${c.file.name.slice(0, 19)}...` : c.file.name}`, value: `${formatTimecode(c.info.duration)}, ${fitFor({ w: c.info.width, h: c.info.height }, { w: r.info?.width || o.w, h: r.info?.height || o.h })}` })),
          ...(clips.length > 8 ? [{ label: `and ${clips.length - 8} more`, value: '' }] : []),
          { label: 'Size', value: r.info ? `${r.info.width}x${r.info.height}` : `${o.w}x${o.h}` },
          { label: 'Method', value: methodText(r) },
          { label: 'Output', value: formatBytes(file.size) },
          { label: 'Time', value: formatDuration(performance.now() - t0) },
          { label: 'Uploaded', value: '0 bytes' },
        ],
        total: { label: 'LENGTH', value: formatTimecode(dur) },
      });
      announce(summary);
    } catch (e) {
      if (isAbort(e)) announce('Cancelled.');
      else {
        ctx.error(errorText(e));
        const f = clips.find((c) => errorText(e).includes(c.file.name));
        if (f && /Convert legacy video/.test(errorText(e))) notice.replaceChildren(legacyOffer(f.file));
      }
    } finally { prog.hide(); cancel.hidden = true; ctrl = null; paint(); }
  }

  sortable({
    container: list,
    describe: (k) => clips.find((c) => c.key === k)?.file.name || 'Clip',
    onReorder: (keys) => { const by = new Map(clips.map((c) => [c.key, c])); clips = keys.map((k) => by.get(k)!); paint(); },
  });

  opts.append(sizeSlot, fmtSlot, field('Quality', segmented('Quality', QUALITY_OPTIONS, quality, (v) => { quality = v as Level; }), 'Used when clips need re-encoding. Clips with identical settings are joined without it.'), fitNote, capsNote);
  root.classList.add('vt');
  root.append(h('style', null, VT_CSS + CSS), drop, status, help, list, opts, h('div', { class: 'row' }, go, cancel), prog.el, notice, h('div', { class: 'vt-results' }, result.el));
  detectCaps().then((c) => {
    caps = c;
    if (!c.webcodecs) { capsNote.replaceChildren(h('p', { class: 'notice notice--err' }, NO_WEBCODECS)); paint(); return; }
    const can = { mp4: c.video.avc, webm: c.video.vp9 };
    if (!can.mp4 && can.webm) out = 'webm';
    const options = [{ value: 'mp4', label: 'MP4 (H.264)' }, { value: 'webm', label: 'WebM (VP9)' }].filter((o) => can[o.value as 'mp4' | 'webm']);
    fmtSlot.replaceChildren(field('Format', segmented('Format', options, out, (v) => { out = v as typeof out; }), options.length < 2 ? `This browser can't encode ${can.mp4 ? 'VP9' : 'H.264'} video, so only ${can.mp4 ? 'MP4' : 'WebM'} is offered.` : undefined));
    if (!can.mp4 && !can.webm) capsNote.replaceChildren(h('p', { class: 'notice notice--err' }, "This browser can't encode H.264 or VP9 video, so clips can't be joined here. Try a recent Chrome, Edge or Safari."));
    paint();
  }).catch(() => undefined);
  if (ctx.initialFiles.length) void add(ctx.initialFiles);
}
