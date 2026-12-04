import type { ToolContext } from '../../kit/types';
import { h, field, segmented } from '../../kit/dom';
import { batchTool, detectCaps, NO_WEBCODECS } from '../convert-video/common';

const TURNS = [
  { value: 'r90', label: '90° right', rotate: 90, flip: false },
  { value: 'r180', label: '180°', rotate: 180, flip: false },
  { value: 'r270', label: '90° left', rotate: 270, flip: false },
  { value: 'fh', label: 'Flip horizontally', rotate: 0, flip: true },
  { value: 'fv', label: 'Flip vertically', rotate: 180, flip: true },
] as const;

/** PRESET keys: `turn` (one of the TURNS values: r90, r180, r270, fh, fv; the starting turn or flip). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  let turn = TURNS.some((t) => t.value === ctx.preset.turn) ? String(ctx.preset.turn) : 'r90';
  let method = 'fast';
  let ok = true;
  const preview = h('p', { class: 'vt-muted' }, 'Preview turns the player below so you can check the direction.');
  const options = h('div', { class: 'panel vt-opts' },
    field('Turn', segmented('Turn', TURNS.map(({ value, label }) => ({ value, label })), turn, (v) => { turn = v; spin(); })),
    field('Method', segmented('Method', [{ value: 'fast', label: 'Fast (rotation flag)' }, { value: 'encode', label: 'Re-encode' }], method, (v) => (method = v)),
      'Fast keeps the quality and takes a moment in MP4 and MOV. WebM, MKV and flips are always re-encoded.'),
    preview);
  const tool = batchTool(root, ctx, {
    dropLabel: 'Drop videos to rotate', runLabel: 'Rotate', title: 'Rotation statement', options, ready: () => ok,
    job: (file) => {
      const t = TURNS.find((x) => x.value === turn)!;
      const fast = method === 'fast' && !t.flip;
      return { kind: 'convert', file, out: 'same', suffix: '-rotated', video: { rotate: t.rotate as 0 | 90 | 180 | 270, flip: t.flip, allowMetadata: fast, forceTranscode: !fast, quality: fast ? undefined : 'high' }, audio: {} };
    },
    check: (_src, r) => (method === 'fast' && r.video === 're-encoded' && !TURNS.find((x) => x.value === turn)!.flip ? `${r.files[0].name} was re-encoded because this format has no rotation flag.` : null),
  });
  function spin() {
    const t = TURNS.find((x) => x.value === turn)!;
    const v = root.querySelector<HTMLVideoElement>('.vid-preview');
    if (v) v.style.transform = `rotate(${t.rotate}deg)${t.flip ? ' scaleX(-1)' : ''}`;
  }
  spin();
  detectCaps().then((c) => { if (!c.webcodecs) { ok = false; ctx.error(NO_WEBCODECS); tool.refresh(); } });
}
