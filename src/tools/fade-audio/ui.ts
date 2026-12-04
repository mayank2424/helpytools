import type { ToolContext } from '../../kit/types';
import { h, field, input, select } from '../../kit/dom';
import { batchTool } from '../convert-audio/batch';
import { FADE_CURVES, type FadeCurve } from '../convert-audio/dsp';

export function mount(root: HTMLElement, ctx: ToolContext) {
  const fin = input({ type: 'number', min: '0', max: '120', step: '0.1', value: '2', inputmode: 'decimal' });
  const fout = input({ type: 'number', min: '0', max: '120', step: '0.1', value: '3', inputmode: 'decimal' });
  const curve = select(FADE_CURVES.map((c) => ({ value: c.value, label: c.label })), 'exponential');
  const hint = h('p', { class: 'muted', style: 'font-size:13px' });
  const syncHint = () => { hint.textContent = FADE_CURVES.find((c) => c.value === curve.value)?.hint || ''; };
  curve.addEventListener('change', syncHint); syncHint();
  batchTool({
    ctx, root, dropLabel: 'Drop audio files to fade', action: 'Apply fades', statementTitle: 'Fade statement', suffix: '-faded',
    formats: ['same', 'mp3', 'm4a', 'ogg', 'wav', 'flac'], defaultFormat: 'same',
    controls: [h('div', { class: 'grid-3' }, field('Fade in (seconds)', fin), field('Fade out (seconds)', fout), field('Curve', curve)), hint],
    validate: () => (Number(fin.value) < 0 || Number(fout.value) < 0 || Number.isNaN(Number(fin.value)) || Number.isNaN(Number(fout.value)) ? 'Fade lengths must be zero or more seconds.' : null),
    job: (file, format) => ({ kind: 'process', sources: [{ file }], ops: [{ op: 'fade', in: Number(fin.value) || 0, out: Number(fout.value) || 0, curve: curve.value as FadeCurve }], output: { format } }),
    extraLines: () => [{ label: 'Fades', value: `${Number(fin.value) || 0} s in, ${Number(fout.value) || 0} s out` }, { label: 'Curve', value: FADE_CURVES.find((c) => c.value === curve.value)!.label }],
    note: (rs) => (rs.some((r) => (r.res.inputDurations?.[0] || 0) < (Number(fin.value) || 0) + (Number(fout.value) || 0)) ? 'Some files are shorter than both fades together, so the fades overlap.' : undefined),
  });
}
