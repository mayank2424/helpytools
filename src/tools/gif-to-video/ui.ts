import type { ToolContext } from '../../kit/types';
import { h, field, segmented } from '../../kit/dom';
import { batchTool, detectCaps, NO_WEBCODECS, QUALITY_OPTIONS } from '../convert-video/common';
import type { Level, VCodec } from '../convert-video/jobs';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let out: 'mp4' | 'webm' = 'mp4';
  let repeat = 1;
  let bg = '#ffffff';
  let quality: Level = 'high';
  let caps = { avc: true, vp9: true };
  let ok = true;
  const fmtSlot = h('div');
  const options = h('div', { class: 'panel vt-opts' }, fmtSlot,
    field('Play through', segmented('Play through', [1, 2, 3, 5].map((n) => ({ value: String(n), label: n === 1 ? 'Once' : `${n} times` })), '1', (v) => (repeat = Number(v))),
      'Videos have no loop setting. Repeat the animation inside the video, or turn on loop in your player.'),
    field('Background for transparent areas', segmented('Background', [{ value: '#ffffff', label: 'White' }, { value: '#000000', label: 'Black' }], bg, (v) => (bg = v))),
    field('Quality', segmented('Quality', QUALITY_OPTIONS, quality, (v) => (quality = v as Level))));
  const tool = batchTool(root, ctx, {
    accept: ['image/gif', '.gif'], dropLabel: 'Drop animated GIFs', runLabel: 'Convert', title: 'GIF to video', options, preview: false, ready: () => ok,
    job: (file) => ({ kind: 'gif2video', file, out, videoCodec: (out === 'mp4' ? 'avc' : 'vp9') as VCodec, repeat, background: bg, quality }),
    check: (src, r) => `${src.name} ${r.extra?.loop}, ${r.extra?.frames} frames.`,
    note: (d) => d.length === 1 ? `The GIF ${d[0].r.extra?.loop}. Videos have no loop setting; turn on loop in your player.` : 'Videos have no loop setting; turn on loop in your player.',
  });
  detectCaps().then((c) => {
    caps = { avc: c.video.avc, vp9: c.video.vp9 };
    const opts = [{ value: 'mp4', label: 'MP4 (H.264)' }, { value: 'webm', label: 'WebM (VP9)' }].filter((o) => (o.value === 'mp4' ? caps.avc : caps.vp9));
    if (!c.webcodecs || !opts.length) { ok = false; ctx.error(NO_WEBCODECS); tool.refresh(); return; }
    out = opts[0].value as typeof out;
    fmtSlot.replaceChildren(field('Format', segmented('Format', opts, out, (v) => (out = v as typeof out))));
    tool.refresh();
  });
}
