import type { ToolContext } from '../../kit/types';
import { segmented } from '../../kit/dom';
import { liveTool, opts, labelled } from '../word-counter/text-ui';
import { CASES, convertCase, type CaseId } from './logic';

const SAMPLE = `the lord of the rings: the return of the king
how to build a website with HTML and CSS
iPhone sales rose in the first quarter
user account id`;

/** PRESET keys: `case` (one of the CASES ids, the starting case). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  let mode: CaseId = CASES.some((c) => c.id === ctx.preset.case) ? (ctx.preset.case as CaseId) : 'title';
  const seg = segmented('Case', CASES.map((c) => ({ value: c.id, label: c.label })), mode, (v) => { mode = v as CaseId; tool.refresh(); });
  const tool = liveTool(root, ctx, {
    sample: SAMPLE,
    options: opts(labelled('Convert to', seg)),
    outputLabel: 'Converted text',
    downloadName: () => `text-${mode}.txt`,
    compute: (text) => ({ output: convertCase(text, mode) }),
  });
}
