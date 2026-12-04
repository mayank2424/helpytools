import type { ToolContext } from '../../kit/types';
import { batchTool } from '../convert-video/common';

export function mount(root: HTMLElement, ctx: ToolContext) {
  batchTool(root, ctx, {
    dropLabel: 'Drop videos to mute', runLabel: 'Remove sound', title: 'Mute statement',
    job: (file) => ({ kind: 'convert', file, out: 'same', suffix: '-muted', audio: { discard: true } }),
    check: (_s, r) => (r.video === 're-encoded' ? 'The picture had to be re-encoded for this format.' : null),
    note: 'Video copied as it was, sound removed.',
  });
}
