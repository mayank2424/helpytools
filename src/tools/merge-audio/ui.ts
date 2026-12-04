import type { ToolContext } from '../../kit/types';
import { h, dropZone, button, progress, field, input, segmented, announce } from '../../kit/dom';
import { makeFile } from '../../kit/files';
import { formatBytes, formatDuration } from '../../kit/format';
import { runAudio, isAbort, formatPicker, player } from '../convert-audio/client';
import { AUDIO_ACCEPT, FORMATS, formatTime, planOutput } from '../convert-audio/logic';
import type { ProcessResult } from '../convert-audio/jobs';
import { moveItem } from './logic';

const CSS = `.amerge__item { display: flex; align-items: center; gap: 8px; min-height: 52px; padding: 6px 8px 6px 12px; border-bottom: 1px solid var(--rule); }
.amerge__item:last-child { border-bottom: 0; }
.amerge__n { font: 600 12px/1 var(--mono); color: var(--muted); min-width: 2ch; }
.amerge__name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14.5px; }
.amerge__btns { display: flex; gap: 4px; flex: none; }
.amerge__btns .btn { min-width: 44px; min-height: 44px; padding: 0 10px; }`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let files: File[] = [...ctx.initialFiles];
  let join: 'direct' | 'gap' | 'crossfade' = 'direct';
  let ctrl: AbortController | null = null;
  const list = h('ul', { class: 'files', 'aria-label': 'Files in merge order' });
  const seconds = input({ type: 'number', min: '0', max: '30', step: '0.1', value: '1', inputmode: 'decimal' });
  const secField = field('Seconds', seconds);
  const picker = formatPicker({ formats: ['mp3', 'm4a', 'ogg', 'wav', 'flac'], value: 'mp3' });
  const prog = progress();
  const go = button('Merge', () => run(), '', { disabled: true });
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  const playSlot = h('div', { class: 'stack', style: 'gap:8px' });
  const drop = dropZone({
    accept: AUDIO_ACCEPT, multiple: true, label: 'Drop the audio files to join', hint: 'Add as many as you like, in any of MP3, WAV, M4A, OGG, Opus or FLAC.',
    onFiles: (f) => { files = [...files, ...f]; ctx.error(null); paint(); },
    onReject: (bad) => ctx.error(`${bad[0].name} is not an audio file. Merge audio joins MP3, WAV, M4A, OGG, Opus and FLAC.`),
  });
  const move = (i: number, to: number, focus: string) => {
    files = moveItem(files, i, to); paint();
    announce(`${files[to].name} moved to position ${to + 1}.`);
    list.querySelector<HTMLButtonElement>(`[data-k="${focus}-${to}"]`)?.focus();
  };
  function paint() {
    list.replaceChildren(...files.map((f, i) => h('li', { class: 'amerge__item' },
      h('span', { class: 'amerge__n' }, String(i + 1)),
      h('span', { class: 'amerge__name', title: f.name }, f.name),
      h('span', { class: 'files__size' }, formatBytes(f.size)),
      h('span', { class: 'amerge__btns' },
        button('Up', () => move(i, i - 1, 'up'), 'ghost', { class: 'btn--sm', disabled: i === 0, 'aria-label': `Move ${f.name} up`, dataset: { k: `up-${i}` } }),
        button('Down', () => move(i, i + 1, 'down'), 'ghost', { class: 'btn--sm', disabled: i === files.length - 1, 'aria-label': `Move ${f.name} down`, dataset: { k: `down-${i}` } }),
        button('×', () => { files.splice(i, 1); paint(); }, 'ghost', { class: 'btn--sm', 'aria-label': `Remove ${f.name}` })))));
    list.hidden = !files.length;
    go.disabled = files.length < 2;
    hint.textContent = files.length === 1 ? 'Add at least one more file to merge.' : '';
  }
  const hint = h('p', { class: 'muted', style: 'font-size:13px' });
  const syncJoin = () => { secField.hidden = join === 'direct'; secField.querySelector('label')!.textContent = join === 'gap' ? 'Gap of silence (seconds)' : 'Crossfade (seconds)'; };

  async function run() {
    const s = Number(seconds.value);
    if (join !== 'direct' && (!Number.isFinite(s) || s < 0)) { ctx.error('Seconds must be zero or more.'); return; }
    ctx.reset(); ctx.error(null); playSlot.replaceChildren();
    ctrl = new AbortController(); go.disabled = true; cancel.hidden = false;
    const t0 = performance.now();
    try {
      const avail = (await picker.ready).ok;
      const format = planOutput('x.mp3', picker.value, avail);
      const res = await runAudio<ProcessResult>({
        kind: 'process', sources: files.map((file) => ({ file })), output: { format },
        ops: [{ op: 'concat', gap: join === 'gap' ? s : 0, crossfade: join === 'crossfade' ? s : 0 }],
      }, { signal: ctrl.signal, onProgress: (p, l) => prog.set(p, l || 'Working') });
      const fmt = FORMATS[format];
      const out = makeFile(res.bytes as BlobPart, `merged-${files.length}-files.${fmt.ext}`, fmt.mime);
      ctx.emitResult({ files: [out], summary: `Joined ${files.length} files into ${formatTime(res.duration)}.` });
      playSlot.append(h('p', { class: 'label' }, 'Listen to the result'), player(out, `Result: ${out.name}`));
      ctx.statement({
        title: 'Merge statement',
        lines: [
          ...files.slice(0, 8).map((f, i) => ({ label: `${i + 1}. ${f.name}`, value: formatTime(res.inputDurations[i] || 0) })),
          ...(files.length > 8 ? [{ label: `and ${files.length - 8} more`, value: '' }] : []),
          { label: 'Join', value: join === 'direct' ? 'back to back' : join === 'gap' ? `${s} s gaps` : `${s} s crossfades` },
          { label: 'Format', value: `${fmt.label}, ${(res.sampleRate / 1000).toFixed(1)} kHz` },
          { label: 'Uploaded', value: '0 bytes' },
        ],
        total: { label: 'LENGTH', value: formatTime(res.duration) },
        note: `Took ${formatDuration(performance.now() - t0)} on this device.`,
      });
    } catch (e) {
      if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e));
    } finally { prog.hide(); go.disabled = files.length < 2; cancel.hidden = true; ctrl = null; }
  }
  root.append(h('style', null, CSS), drop, list, hint,
    h('div', { class: 'panel stack' },
      h('div', { class: 'field' }, h('p', { class: 'label' }, 'Between files'), segmented('Between files', [{ value: 'direct', label: 'Back to back' }, { value: 'gap', label: 'Gap' }, { value: 'crossfade', label: 'Crossfade' }], join, (v) => { join = v as typeof join; syncJoin(); })),
      secField, picker.el),
    h('div', { class: 'row' }, go, cancel), prog.el, playSlot);
  syncJoin(); paint();
}
