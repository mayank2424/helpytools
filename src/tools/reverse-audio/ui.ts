import type { ToolContext } from '../../kit/types';
import { batchTool } from '../convert-audio/batch';

export function mount(root: HTMLElement, ctx: ToolContext) {
  batchTool({
    ctx, root, dropLabel: 'Drop audio files to reverse', action: 'Reverse', statementTitle: 'Reverse statement', suffix: '-reversed',
    formats: ['same', 'mp3', 'm4a', 'ogg', 'wav', 'flac'], defaultFormat: 'same',
    job: (file, format) => ({ kind: 'process', sources: [{ file }], ops: [{ op: 'reverse' }], output: { format } }),
  });
}
