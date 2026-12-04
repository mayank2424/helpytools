import type { ToolContext } from '../../kit/types';
import { h, field, segmented } from '../../kit/dom';
import { batchTool, detectCaps } from '../convert-video/common';

/** PRESET keys: `to` (m4a, mp3 or wav; the starting format). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  let fmt: 'm4a' | 'mp3' | 'wav' = (['m4a', 'mp3', 'wav'] as const).find((f) => f === ctx.preset.to) || 'm4a';
  let aac = true;
  const hint = h('p', { class: 'vt-muted' }, 'M4A copies AAC sound without re-encoding. MP3 is encoded at 192 kbps. WAV is uncompressed 16-bit.');
  const options = h('div', { class: 'panel vt-opts' },
    field('Format', segmented('Format', [{ value: 'm4a', label: 'M4A (AAC)' }, { value: 'mp3', label: 'MP3' }, { value: 'wav', label: 'WAV' }], fmt, (v) => (fmt = v as typeof fmt))), hint);
  batchTool(root, ctx, {
    dropLabel: 'Drop videos', runLabel: 'Extract', title: 'Audio extraction', options, preview: false,
    job: (file) => ({ kind: 'convert', file, out: fmt, audio: fmt === 'mp3' ? { bitrate: 192_000 } : fmt === 'm4a' && !aac ? {} : {} }),
    check: (_s, r) => (fmt === 'm4a' && r.audio === 're-encoded' ? `The sound in ${r.input?.name} is ${r.input?.acodec?.toUpperCase()}, so it was converted to AAC for M4A.` : null),
  });
  detectCaps().then((c) => { aac = c.audio.aac; if (!aac) hint.textContent += ' This browser has no AAC encoder: M4A works only for videos that already have AAC sound; use MP3 or WAV otherwise.'; });
}
