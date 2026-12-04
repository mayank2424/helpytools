import type { ToolContext } from '../../kit/types';
import { h, field, input, select, segmented, checkbox, debounce } from '../../kit/dom';
import { batchTool } from '../convert-audio/batch';
import { analyze, isAbort, fmtDb, fmtLufs } from '../convert-audio/client';
import { formatTime } from '../convert-audio/logic';
import type { Measure } from '../convert-audio/jobs';
import { LOUDNESS_TARGETS, plannedGain, predictPeak, type VolumeMode } from './logic';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let mode: VolumeMode = 'gain';
  let measures: Measure[] = [];
  let measuredFor: File[] = [];
  const gain = input({ type: 'number', min: '-40', max: '40', step: '0.5', value: '6', inputmode: 'decimal' });
  const peakT = input({ type: 'number', min: '-20', max: '0', step: '0.1', value: '-1', inputmode: 'decimal' });
  const lufsT = select(LOUDNESS_TARGETS, '-14');
  const ceiling = checkbox('Stop at -1 dBFS so it never clips', true, () => paintTable());
  const gainF = field('Gain (dB)', gain, 'Positive is louder. +6 dB is about twice the amplitude.');
  const peakF = field('Peak target (dBFS)', peakT, '0 dBFS is full scale. -1 dBFS leaves headroom for MP3 and AAC.');
  const lufsF = field('Loudness target', lufsT);
  const table = h('div', { class: 'table-wrap' });
  const warn = h('p', { class: 'notice notice--err', role: 'status', hidden: true });
  const method = h('p', { class: 'muted', style: 'font-size:13px' }, 'Loudness is integrated loudness per ITU-R BS.1770-4 (EBU R 128 gating). Peak is the highest sample level.');
  const value = () => (mode === 'gain' ? Number(gain.value) : mode === 'peak' ? Number(peakT.value) : Number(lufsT.value));
  const ceil = () => (mode !== 'gain' && ceiling.input.checked ? -1 : undefined);
  const paint = () => { gainF.hidden = mode !== 'gain'; peakF.hidden = mode !== 'peak'; lufsF.hidden = mode !== 'loudness'; ceiling.hidden = mode === 'gain'; paintTable(); };
  function paintTable() {
    if (!measures.length) { table.replaceChildren(); warn.hidden = true; return; }
    let clipping = 0;
    const rows = measures.map((m, i) => {
      const g = plannedGain(mode, value(), m.peakDb, m.lufs, ceil());
      const pred = g === null ? null : predictPeak(m.peakDb, g);
      if (pred?.clips) clipping++;
      return h('tr', null, h('td', null, measuredFor[i]?.name || ''), h('td', { class: 'mono' }, formatTime(m.duration)), h('td', { class: 'mono' }, fmtDb(m.peakDb)), h('td', { class: 'mono' }, fmtLufs(m.lufs)),
        h('td', { class: 'mono' }, g === null ? 'no change' : fmtDb(g, 'dB')), h('td', { class: 'mono', style: pred?.clips ? 'color:var(--err)' : '' }, pred ? fmtDb(pred.peakDb) : ''));
    });
    table.replaceChildren(h('table', { class: 'table' }, h('thead', null, h('tr', null, ...['File', 'Length', 'Peak', 'Loudness', 'Gain', 'New peak'].map((t) => h('th', { scope: 'col' }, t)))), h('tbody', null, rows)));
    warn.hidden = !clipping;
    warn.textContent = clipping ? `Clipping warning: ${clipping === 1 ? 'one file' : `${clipping} files`} would go above 0 dBFS and the loud parts would be cut off. Lower the gain${mode === 'gain' ? '' : ' or turn on the -1 dBFS stop'}.` : '';
  }
  const repaint = debounce(paintTable, 80);
  for (const el of [gain, peakT, lufsT]) el.addEventListener('input', repaint), el.addEventListener('change', repaint);
  let actl: AbortController | null = null;
  const measureFiles = async (files: File[]) => {
    actl?.abort();
    if (!files.length) { measures = []; measuredFor = []; paintTable(); return; }
    actl = new AbortController();
    table.replaceChildren(h('p', { class: 'muted' }, 'Measuring peak and loudness'));
    try { measures = await analyze(files, { signal: actl.signal }); measuredFor = [...files]; paintTable(); }
    catch (e) { if (!isAbort(e)) { table.replaceChildren(); ctx.error(e instanceof Error ? e.message : String(e)); } }
  };
  batchTool({
    ctx, root, dropLabel: 'Drop audio files to change their volume', action: 'Apply', statementTitle: 'Volume statement', suffix: '-volume',
    formats: ['same', 'mp3', 'm4a', 'ogg', 'wav', 'flac'], defaultFormat: 'same',
    controls: [
      h('div', { class: 'field' }, h('p', { class: 'label' }, 'Mode'), segmented('Mode', [{ value: 'gain', label: 'Gain in dB' }, { value: 'peak', label: 'Normalise peak' }, { value: 'loudness', label: 'Normalise loudness' }], mode, (v) => { mode = v as VolumeMode; paint(); })),
      h('div', { class: 'grid-2' }, gainF, peakF, lufsF), ceiling, method, table, warn,
    ],
    onFilesChange: (files) => { if (files.length !== measuredFor.length || files.some((f, i) => f !== measuredFor[i])) void measureFiles(files); },
    validate: () => (Number.isFinite(value()) ? null : 'Enter a number for the level.'),
    job: (file, format) => ({
      kind: 'process', sources: [{ file }], measure: true, output: { format },
      ops: [mode === 'gain' ? { op: 'gain', db: value() } : { op: 'normalize', mode, target: value(), ceiling: ceil() }],
    }),
    line: (r) => ({ label: r.out.name, value: `${fmtDb(r.res.before!.peakDb)} to ${fmtDb(r.res.after!.peakDb)}` }),
    extraLines: (rs) => [
      { label: 'Loudness before', value: fmtLufs(rs[0].res.before!.lufs) },
      { label: 'Loudness after', value: fmtLufs(rs[0].res.after!.lufs) },
      { label: 'Method', value: 'BS.1770-4' },
    ],
    note: (rs) => {
      const clipped = rs.filter((r) => (r.res.clipped || 0) > 0).length;
      const notes = rs.flatMap((r) => r.res.notes || []).filter((n) => !n.startsWith('Applied'));
      return [clipped ? `${clipped === 1 ? 'One file' : `${clipped} files`} clipped above 0 dBFS.` : '', ...new Set(notes)].filter(Boolean).join(' ') || undefined;
    },
  });
  paint();
}
