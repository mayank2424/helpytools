import type { ToolContext } from '../../kit/types';
import { h, field, segmented, input, checkbox } from '../../kit/dom';
import { batchTool, detectCaps, NO_WEBCODECS, probeFile, QUALITY_OPTIONS } from '../convert-video/common';
import { scaleToShortSide, scaleToWidth, even, dims } from '../convert-video/logic';
import type { Level, MediaInfo } from '../convert-video/jobs';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let preset = '720';
  let quality: Level = 'high';
  let ok = true;
  const cache = new Map<File, MediaInfo>();
  const wIn = input({ type: 'number', min: '16', step: '2', value: '1280', inputmode: 'numeric', class: 'input vt-num' }) as HTMLInputElement;
  const hIn = input({ type: 'number', min: '16', step: '2', value: '720', inputmode: 'numeric', class: 'input vt-num' }) as HTMLInputElement;
  const keep = checkbox('Keep aspect ratio (height follows width)', true, () => { hIn.disabled = keep.input.checked; show(); });
  hIn.disabled = true;
  const custom = h('div', { class: 'stack', hidden: true }, h('div', { class: 'row' }, field('Width', wIn), field('Height', hIn)), keep);
  const out = h('p', { class: 'vt-muted', 'aria-live': 'polite', 'data-resize-plan': '' });
  wIn.addEventListener('input', () => show());
  hIn.addEventListener('input', () => show());

  const sizeFor = (i: MediaInfo) => {
    if (preset !== 'custom') return scaleToShortSide(i.width, i.height, Number(preset));
    const w = Number(wIn.value);
    if (keep.input.checked) return scaleToWidth(i.width, i.height, w);
    return { width: even(w), height: even(Number(hIn.value)) };
  };
  let first: MediaInfo | null = null;
  function show() {
    if (!first) { out.textContent = ''; return; }
    const s = sizeFor(first);
    out.textContent = `${first.name}: ${dims(first.width, first.height)} to ${dims(s.width, s.height)}.${preset !== 'custom' && s.width === even(first.width) && s.height === even(first.height) ? ' Already at or below this size, so it stays as it is.' : ''}`;
  }
  const info = async (f: File) => { let i = cache.get(f); if (!i) { i = await probeFile(f); cache.set(f, i); } return i; };

  const options = h('div', { class: 'panel vt-opts' },
    field('Size', segmented('Size', [{ value: '2160', label: '2160p (4K)' }, { value: '1080', label: '1080p' }, { value: '720', label: '720p' }, { value: '480', label: '480p' }, { value: 'custom', label: 'Custom' }], preset, (v) => { preset = v; custom.hidden = v !== 'custom'; show(); })),
    custom,
    field('Quality', segmented('Quality', QUALITY_OPTIONS, quality, (v) => (quality = v as Level))),
    out);
  const tool = batchTool(root, ctx, {
    dropLabel: 'Drop videos to resize', runLabel: 'Resize', title: 'Resize statement', options, ready: () => ok,
    onFiles: (files) => { first = null; show(); if (files[0]) info(files[0]).then((i) => { first = i; show(); }).catch((e) => ctx.error(e instanceof Error ? e.message : String(e))); },
    check: (src, r) => (r.video === 'copied' ? `${src.name} is already at or below this size, so it was copied unchanged.` : null),
    job: async (file) => {
      if (preset === 'custom' && (!(Number(wIn.value) >= 16) || (!keep.input.checked && !(Number(hIn.value) >= 16)))) throw new Error('Type a width (and height) of at least 16 pixels.');
      const i = await info(file);
      const s = sizeFor(i);
      const same = s.width === even(i.width) && s.height === even(i.height);
      return { kind: 'convert', file, out: 'same', suffix: `-${Math.min(s.width, s.height)}p`, video: same ? {} : { width: s.width, height: s.height, quality, forceTranscode: true }, audio: {} };
    },
  });
  detectCaps().then((c) => { if (!c.webcodecs) { ok = false; ctx.error(NO_WEBCODECS); tool.refresh(); } });
}
