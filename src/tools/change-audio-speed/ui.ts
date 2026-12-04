import type { ToolContext } from '../../kit/types';
import { h, field, input, checkbox } from '../../kit/dom';
import { batchTool } from '../convert-audio/batch';
import { formatTime } from '../convert-audio/logic';
import { clampSpeed, pitchChange, speedLimits } from './logic';

export function mount(root: HTMLElement, ctx: ToolContext) {
  const speed = input({ type: 'number', min: '0.25', max: '4', step: '0.05', value: '1.25', inputmode: 'decimal' });
  const semis = input({ type: 'number', min: '-12', max: '12', step: '1', value: '0', inputmode: 'numeric' });
  const keep = checkbox('Keep pitch (time stretch)', true, () => sync());
  const info = h('p', { class: 'muted', style: 'font-size:13px', role: 'status' });
  const honest = h('p', { class: 'notice', style: 'font-size:13px' }, 'Quality note: keeping the pitch uses WSOLA time stretching. It suits speech and practice; on dense music, large changes can sound smeared or echoey. Without it, audio is resampled cleanly, like a tape.');
  const sync = () => {
    const lim = speedLimits(keep.input.checked);
    speed.min = String(lim.min); speed.max = String(lim.max);
    const s = Number(speed.value);
    const sem = Number(semis.value) || 0;
    if (!Number.isFinite(s) || s <= 0) { info.textContent = 'Enter a speed such as 1.25.'; return; }
    const c = clampSpeed(s, keep.input.checked);
    const p = pitchChange(c, keep.input.checked, sem);
    info.textContent = `${c}x speed${c !== s ? ` (limited to ${lim.min}x to ${lim.max}x)` : ''}. Pitch ${p === 0 ? 'unchanged' : `${p > 0 ? 'up' : 'down'} ${Math.abs(p).toFixed(2).replace(/\.?0+$/, '')} semitones`}. A 1:00 file becomes ${formatTime(60 / c)}.`;
  };
  for (const e of [speed, semis]) e.addEventListener('input', sync);
  sync();
  batchTool({
    ctx, root, dropLabel: 'Drop audio files to change speed or pitch', action: 'Apply', statementTitle: 'Speed statement', suffix: '-speed',
    formats: ['same', 'mp3', 'm4a', 'ogg', 'wav', 'flac'], defaultFormat: 'same',
    controls: [h('div', { class: 'grid-2' }, field('Speed (x)', speed, '1 is the original speed. 2 is twice as fast.'), field('Pitch shift (semitones)', semis, '12 semitones is one octave.')), keep, info, honest],
    validate: () => { const s = Number(speed.value); const p = Number(semis.value); return !Number.isFinite(s) || s <= 0 ? 'Enter a speed such as 1.25.' : !Number.isFinite(p) || Math.abs(p) > 12 ? 'Pitch shift goes from -12 to 12 semitones.' : null; },
    job: (file, format) => ({ kind: 'process', sources: [{ file }], output: { format }, ops: [{ op: 'speed', speed: clampSpeed(Number(speed.value), keep.input.checked), preservePitch: keep.input.checked, semitones: Number(semis.value) || 0 }] }),
    line: (r) => ({ label: r.out.name, value: `${formatTime(r.res.inputDurations?.[0] || 0)} to ${formatTime(r.res.duration)}` }),
    extraLines: () => { const s = clampSpeed(Number(speed.value), keep.input.checked); const p = pitchChange(s, keep.input.checked, Number(semis.value) || 0); return [{ label: 'Speed', value: `${s}x` }, { label: 'Pitch', value: `${p >= 0 ? '+' : ''}${p.toFixed(2)} semitones` }, { label: 'Method', value: keep.input.checked ? 'WSOLA stretch' : 'Resample' }]; },
  });
}
