import type { ToolContext } from '../../kit/types';
import { h, field, select, checkbox, button, dropZone, copyButton, announce } from '../../kit/dom';
import { renameExt } from '../../kit/files';
import { formatBytes, formatDuration } from '../../kit/format';
import { isAbort } from '../../kit/job';
import { progressEta, formatTimecode } from '../convert-video/common';
import { whisperGate, decodePcm, transcribe, languageName, WHISPER_NAME } from './whisper';
import { toText, toSrt, toVtt, clock, wordCount, segmentsToCues, LANGUAGES, type Segment } from './logic';

export const TA_CSS = `
.ta .ta-out{display:flex;flex-direction:column;gap:12px}
.ta .ta-lines{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;max-height:420px;overflow:auto;border:1px solid var(--rule);border-radius:8px;background:var(--card);padding:12px}
.ta .ta-lines li{display:grid;grid-template-columns:auto 1fr;gap:12px;align-items:baseline;line-height:1.5}
.ta .ta-time{font:12px/1.5 var(--mono);color:var(--muted);white-space:nowrap}
.ta .ta-wait{font-size:13px;color:var(--muted)}
`;

/** PRESET keys: `out` (srt or vtt; offer only that subtitle file instead of TXT, SRT and VTT together). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  const only = ctx.preset.out === 'srt' || ctx.preset.out === 'vtt' ? ctx.preset.out : null;
  let file: File | null = null;
  let segments: Segment[] = [];
  let modelReady = false;
  let busy = false;
  let ctrl: AbortController | null = null;
  let lastDuration = 0;

  const gate = whisperGate();
  const status = h('p', { class: 'ta-wait', role: 'status' });
  const lang = select(LANGUAGES, 'auto');
  const stamps = checkbox('Put a timestamp before each line of the text file', false, () => { if (segments.length && !busy) publish(); });
  const go = button('Transcribe', () => run(), '', { disabled: true });
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  const prog = progressEta();
  const lines = h('ol', { class: 'ta-lines', 'aria-label': 'Transcript', tabindex: '0' });
  const copy = copyButton(() => toText(segments, stamps.input.checked), 'Copy text');
  const out = h('div', { class: 'ta-out', hidden: true }, h('div', { class: 'toolbar' }, copy), lines);

  const ready = () => {
    go.disabled = !file || !modelReady || busy;
    status.textContent = file && !modelReady ? `${file.name} is ready. Download ${WHISPER_NAME} above to start.` : file ? `${file.name}, ${formatBytes(file.size)}.` : '';
  };
  gate.ready.then(() => { modelReady = true; ready(); });

  const drop = dropZone({
    accept: ctx.meta.accepts, label: 'Drop an audio or video file', hint: 'MP3, WAV, M4A, OGG, FLAC, MP4, MOV and more. Nothing is uploaded.',
    onFiles: (f) => { file = f[0]; ctx.error(null); ctx.reset(); ready(); },
    onReject: (bad) => ctx.error(`${bad[0].name} is not an audio or video file. Choose a recording such as MP3, WAV, M4A or MP4.`),
  });

  const addLines = (segs: Segment[]) => {
    lines.append(...segs.map((s) => h('li', null, h('span', { class: 'ta-time' }, clock(s.start)), h('span', null, s.text))));
    lines.scrollTop = lines.scrollHeight;
  };

  function publish() {
    if (!file) return;
    const text = toText(segments, stamps.input.checked);
    const cues = segmentsToCues(segments);
    const all = [
      new File([text], renameExt(file.name, 'txt'), { type: 'text/plain' }),
      new File([toSrt(cues)], renameExt(file.name, 'srt'), { type: 'application/x-subrip' }),
      new File([toVtt(cues)], renameExt(file.name, 'vtt'), { type: 'text/vtt' }),
    ];
    ctx.emitResult({
      files: only ? all.filter((f) => f.name.endsWith(`.${only}`)) : all,
      summary: `${wordCount(segments)} words from ${formatTimecode(lastDuration)} of sound, as ${only ? only.toUpperCase() : 'TXT, SRT and VTT'}.`,
    });
  }

  async function run() {
    if (!file || !modelReady) return;
    const f = file;
    ctx.reset(); ctx.error(null);
    segments = []; lines.replaceChildren(); out.hidden = true;
    busy = true; ready();
    ctrl = new AbortController(); cancel.hidden = false;
    prog.start('Reading the sound');
    const t0 = performance.now();
    try {
      const { pcm, duration } = await decodePcm(f, { signal: ctrl.signal, onProgress: (p) => prog.set(p * 0.1, 'Reading the sound') });
      lastDuration = duration;
      const language = lang.value === 'auto' ? null : lang.value;
      out.hidden = false;
      const { segments: segs, language: heard } = await transcribe(pcm, language, {
        signal: ctrl.signal,
        onProgress: (p, label) => prog.set(0.1 + p * 0.9, label || 'Listening'),
        onSegments: (s) => { segments.push(...s); addLines(s); },
      });
      segments = segs;
      if (!segments.length) {
        out.hidden = true;
        ctx.error(`No speech was found in ${f.name}. Check that the recording has someone talking and that the sound is not muted.`);
        return;
      }
      publish();
      const picked = language ? languageName(language) : `${languageName(heard)} (detected)`;
      ctx.statement({
        title: 'Transcript statement',
        lines: [
          { label: 'File', value: f.name.length > 28 ? `${f.name.slice(0, 25)}...` : f.name },
          { label: 'Length', value: formatTimecode(duration) },
          { label: 'Language', value: picked },
          { label: 'Lines', value: String(segments.length) },
          { label: 'Model', value: WHISPER_NAME },
          { label: 'Time', value: formatDuration(performance.now() - t0) },
        ],
        total: { label: 'WORDS', value: String(wordCount(segments)) },
        note: 'Transcribed on this device. Nothing was uploaded.',
      });
      announce(`Transcript ready: ${wordCount(segments)} words.`);
    } catch (e) {
      if (isAbort(e)) { announce('Cancelled.'); if (!segments.length) out.hidden = true; }
      else { out.hidden = !segments.length; ctx.error(e instanceof Error ? e.message : String(e)); }
    } finally {
      busy = false; ctrl = null; prog.hide(); cancel.hidden = true; ready();
    }
  }

  root.classList.add('ta');
  root.append(h('style', null, TA_CSS), gate.el, drop, status,
    h('div', { class: 'row' }, field('Language', lang), stamps),
    h('div', { class: 'row' }, go, cancel), prog.el, out);
  if (ctx.initialFiles[0]) { file = ctx.initialFiles[0]; ready(); }
}
