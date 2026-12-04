import type { ToolContext } from '../../kit/types';
import { h, field, segmented, button, input, range, announce } from '../../kit/dom';
import { isAbort } from '../../kit/job';
import { CSS, runMedia, progressEta, errorText, formatBytes, formatDuration } from '../convert-video/common';
import { EDITOR_CSS, singleVideo, type Loaded } from '../convert-video/editor';
import { everyNSeconds, formatTimecode, snapToFrame } from '../convert-video/logic';
import type { JobResult } from '../convert-video/jobs';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let loaded: Loaded | null = null;
  let picked: number[] = [];
  let mode: 'pick' | 'every' = 'pick';
  let fmt: 'png' | 'jpeg' = 'png';
  let output: 'files' | 'sheet' = 'files';
  const fps = () => loaded?.info.fps || 30;
  const pos = range(0, 1, 0.001, 0, (v) => seek(v));
  const timeOut = h('output', { class: 'mono', 'aria-live': 'off' }, '0:00.000');
  const list = h('div', { class: 'vt-chips', 'aria-label': 'Picked frames', role: 'list' });
  const every = input({ type: 'number', min: '0.1', step: '0.5', value: '1', inputmode: 'decimal', class: 'input vt-num' }) as HTMLInputElement;
  const count = h('p', { class: 'vt-muted', 'aria-live': 'polite', 'data-frame-count': '' });
  const pickBox = h('div', { class: 'stack' },
    h('div', { class: 'row' },
      button('Previous frame', () => seek(sv.video.currentTime - 1 / fps()), 'ghost', { class: 'btn--sm' }),
      button('Next frame', () => seek(sv.video.currentTime + 1 / fps()), 'ghost', { class: 'btn--sm' }),
      button('Add this frame', () => add(sv.video.currentTime), '', { class: 'btn--sm' })),
    list);
  const everyBox = h('div', { class: 'stack', hidden: true }, field('Every how many seconds', every));
  const editor = h('div', { class: 'stack', hidden: true });
  const prog = progressEta();
  let ctrl: AbortController | null = null;
  const go = button('Save frames', () => run(), '', { disabled: true });
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  every.addEventListener('input', () => describe());

  function seek(t: number) {
    if (!loaded) return;
    const v = Math.max(0, Math.min(loaded.info.duration - 0.001, snapToFrame(t, fps())));
    sv.video.currentTime = v;
    pos.value = String(v);
    timeOut.textContent = formatTimecode(v);
  }
  function add(t: number) {
    const v = snapToFrame(t, fps());
    if (!picked.some((p) => Math.abs(p - v) < 1e-3)) picked = [...picked, v].sort((a, b) => a - b);
    paintList();
    announce(`Added the frame at ${formatTimecode(v)}.`);
  }
  function times(): number[] {
    if (!loaded) return [];
    return mode === 'pick' ? (picked.length ? picked : [snapToFrame(sv.video.currentTime, fps())]) : everyNSeconds(loaded.info.duration, Number(every.value) || 0, 500);
  }
  function describe() {
    const n = times().length;
    count.textContent = mode === 'pick' && !picked.length ? 'No frames added yet: the frame on screen will be saved.' : `${n} ${n === 1 ? 'frame' : 'frames'} will be saved${mode === 'every' && n >= 500 ? ' (the first 500)' : ''}.`;
    go.disabled = !loaded || !n;
  }
  function paintList() {
    list.replaceChildren(...picked.map((t) => h('span', { role: 'listitem', class: 'chip' }, formatTimecode(t),
      h('button', { type: 'button', class: 'files__remove', 'aria-label': `Remove frame at ${formatTimecode(t)}`, onclick: () => { picked = picked.filter((p) => p !== t); paintList(); } }, '×'))));
    describe();
  }

  const sv = singleVideo(ctx, {
    label: 'Drop a video',
    onLoad: (l) => {
      loaded = l; picked = [];
      pos.max = String(l.info.duration); pos.step = String(1 / fps());
      seek(0); paintList();
      editor.hidden = false;
    },
    onClear: () => { editor.hidden = true; go.disabled = true; },
  });
  sv.video.addEventListener('timeupdate', () => { pos.value = String(sv.video.currentTime); timeOut.textContent = formatTimecode(sv.video.currentTime); });

  async function run() {
    if (!loaded) return;
    const ts = times();
    ctx.reset(); ctx.error(null);
    ctrl = new AbortController(); cancel.hidden = false; go.disabled = true;
    prog.start('Decoding frames');
    const t0 = performance.now();
    try {
      const file = loaded.file;
      const r = await runMedia<JobResult>({
        kind: 'frames', file, times: ts, format: fmt, quality: 0.92,
        sheet: output === 'sheet' ? { columns: ts.length <= 4 ? ts.length : ts.length <= 9 ? 3 : 4, thumbWidth: Math.min(320, loaded.info.width), labels: true } : undefined,
      }, { signal: ctrl.signal, onProgress: (p, lab) => prog.set(p, lab || 'Decoding frames') });
      const files = r.files.map((o) => new File([o.blob], o.name, { type: o.mime }));
      if (!files.length) throw new Error('No frames could be read at those times.');
      const total = files.reduce((n, f) => n + f.size, 0);
      ctx.emitResult({ files, summary: output === 'sheet' ? `A contact sheet of ${ts.length} frames, ${formatBytes(total)}.` : `${files.length} ${files.length === 1 ? 'frame' : 'frames'} as ${fmt === 'png' ? 'PNG' : 'JPG'}, ${formatBytes(total)}.` });
      ctx.statement({
        title: 'Frame grab',
        lines: [
          { label: 'Video', value: file.name.length > 28 ? `${file.name.slice(0, 25)}...` : file.name },
          { label: 'Frame size', value: `${loaded.info.width}x${loaded.info.height}` },
          { label: 'Frames', value: String(ts.length) },
          { label: 'Times', value: ts.length <= 3 ? ts.map((t) => formatTimecode(t)).join(', ') : `${formatTimecode(ts[0])} to ${formatTimecode(ts[ts.length - 1])}` },
          { label: 'Format', value: output === 'sheet' ? `contact sheet, ${fmt === 'png' ? 'PNG' : 'JPG'}` : fmt === 'png' ? 'PNG' : 'JPG' },
          { label: 'Time', value: formatDuration(performance.now() - t0) },
        ],
        total: { label: 'OUTPUT', value: formatBytes(total) },
      });
    } catch (e) {
      if (!isAbort(e)) ctx.error(errorText(e));
    } finally { prog.hide(); cancel.hidden = true; ctrl = null; describe(); }
  }

  editor.append(
    h('div', { class: 'row' }, field('Position', pos), timeOut),
    field('Which frames', segmented('Which frames', [{ value: 'pick', label: 'Frames I pick' }, { value: 'every', label: 'Every N seconds' }], mode, (v) => {
      mode = v as typeof mode; pickBox.hidden = mode !== 'pick'; everyBox.hidden = mode !== 'every'; describe();
    })),
    pickBox, everyBox,
    h('div', { class: 'grid-2' },
      field('Format', segmented('Format', [{ value: 'png', label: 'PNG' }, { value: 'jpeg', label: 'JPG' }], fmt, (v) => (fmt = v as typeof fmt))),
      field('Save as', segmented('Save as', [{ value: 'files', label: 'Separate images' }, { value: 'sheet', label: 'Contact sheet' }], output, (v) => (output = v as typeof output)))),
    count);
  pos.style.width = 'min(520px, 100%)';
  root.classList.add('vt');
  root.append(h('style', null, CSS + EDITOR_CSS), sv.drop, sv.status, sv.notice, sv.wrap, editor, h('div', { class: 'row' }, go, cancel), prog.el);
}
