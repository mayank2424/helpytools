import type { ToolContext } from '../../kit/types';
import { h, field, segmented } from '../../kit/dom';
import { batchTool, detectCaps, missingNotice, NO_WEBCODECS, QUALITY_OPTIONS } from './common';
import type { Level, VCodec } from './jobs';

const FORMATS: { value: string; label: string; codec: VCodec; out: 'mp4' | 'webm'; name: string }[] = [
  { value: 'mp4', label: 'MP4 (H.264)', codec: 'avc', out: 'mp4', name: 'H.264' },
  { value: 'webm-vp9', label: 'WebM (VP9)', codec: 'vp9', out: 'webm', name: 'VP9' },
  { value: 'webm-av1', label: 'WebM (AV1)', codec: 'av1', out: 'webm', name: 'AV1' },
];

/** PRESET keys: `to` (one of the FORMATS values: mp4, webm-vp9, webm-av1; the starting output format). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  let fmt = FORMATS.some((f) => f.value === ctx.preset.to) ? String(ctx.preset.to) : 'mp4';
  let quality = 'same';
  let ok = true;
  const fmtSlot = h('div');
  const capsNote = h('div');
  const qual = segmented('Quality', [{ value: 'same', label: 'Same as source' }, ...QUALITY_OPTIONS], quality, (v) => (quality = v));
  const options = h('div', { class: 'panel vt-opts' },
    field('Output format', fmtSlot),
    field('Quality', qual, '"Same as source" copies the video without re-encoding when the format allows it, which is fast and lossless.'),
    capsNote);
  const tool = batchTool(root, ctx, {
    dropLabel: 'Drop videos here', runLabel: 'Convert', title: 'Video conversion',
    options,
    ready: () => ok,
    job: (file) => {
      const f = FORMATS.find((x) => x.value === fmt)!;
      return { kind: 'convert', file, out: f.out, video: { codec: f.codec, quality: quality === 'same' ? undefined : quality as Level }, audio: {} };
    },
    note: (d) => d.some(({ r }) => r.video === 'copied') ? 'Copied without re-encoding where the format allowed it.' : undefined,
  });
  detectCaps().then((caps) => {
    if (!caps.webcodecs) { ok = false; ctx.error(NO_WEBCODECS); tool.refresh(); return; }
    const avail = FORMATS.filter((f) => caps.video[f.codec]);
    if (!avail.length) { ok = false; ctx.error(NO_WEBCODECS); tool.refresh(); return; }
    if (!avail.some((f) => f.value === fmt)) fmt = avail[0].value;
    fmtSlot.replaceChildren(segmented('Output format', avail.map(({ value, label }) => ({ value, label })), fmt, (v) => (fmt = v)));
    capsNote.replaceChildren(missingNotice(FORMATS.filter((f) => !caps.video[f.codec]).map((f) => f.name)) || '');
    tool.refresh();
  });
}
