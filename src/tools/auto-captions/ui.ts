import type { ToolContext } from '../../kit/types';
import { h, field, select, button, segmented, announce, objectUrlSlot } from '../../kit/dom';
import { renameExt } from '../../kit/files';
import { formatDuration } from '../../kit/format';
import { isAbort } from '../../kit/job';
import { CSS as VCSS, runMedia, progressEta, errorText, detectCaps, NO_WEBCODECS, fileLines, sizeTotal } from '../convert-video/common';
import { EDITOR_CSS, singleVideo, type Loaded } from '../convert-video/editor';
import type { JobResult } from '../convert-video/jobs';
import { toSrt, toVtt, SIZE_PRESETS, type Cue, type SubStyle } from '../burn-subtitles/logic';
import { whisperGate, decodePcm, transcribe, languageName, WHISPER_NAME } from '../transcribe-audio/whisper';
import { segmentsToCues, LANGUAGES, type Segment } from '../transcribe-audio/logic';
import { showTime, parseTime, cueProblem, tidyCues } from './logic';

const STYLE = `
.ac .ac-cues{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px;max-height:520px;overflow:auto}
.ac .ac-cue{display:grid;grid-template-columns:minmax(0,130px) minmax(0,130px) minmax(0,1fr) auto;gap:8px;align-items:start;padding:10px;border:1px solid var(--rule);border-radius:8px;background:var(--card)}
.ac .ac-cue .input{font-family:var(--mono);font-size:13px;min-width:0;width:100%}
.ac .ac-cue textarea{min-height:44px;width:100%;resize:vertical}
.ac .ac-cue [aria-invalid="true"]{border-color:var(--err)}
.ac .ac-h{font-size:16px;margin:10px 0 -4px}
@media (max-width:620px){.ac .ac-cue{grid-template-columns:1fr 1fr}.ac .ac-cue textarea{grid-column:1 / -1}}
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let loaded: Loaded | null = null;
  let cues: Cue[] = [];
  let modelReady = false;
  let busy = false;
  let canBurn = true;
  let ctrl: AbortController | null = null;
  const style: SubStyle = { size: SIZE_PRESETS.medium, position: 'bottom', box: true, color: '#FFFFFF' };
  const trackSlot = objectUrlSlot();

  const gate = whisperGate();
  const lang = select(LANGUAGES, 'auto');
  const make = button('Make captions', () => makeCaptions(), '', { disabled: true });
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  const prog = progressEta();
  const list = h('ol', { class: 'ac-cues', 'aria-label': 'Captions' });
  const save = button('Save SRT and VTT', () => saveFiles(), 'ghost');
  const burn = button('Burn into video', () => burnIn());
  const add = button('Add a caption', () => { const t = loaded ? sv.video.currentTime : 0; cues.push({ start: t, end: t + 2, text: 'New caption' }); cues = tidyCues(cues); paintList(); refresh(); }, 'ghost', { class: 'btn--sm' });
  const editor = h('div', { class: 'stack', hidden: true },
    h('h3', { class: 'ac-h' }, 'Captions'), list, h('div', { class: 'row' }, add),
    h('h3', { class: 'ac-h' }, 'Look when burned in'),
    h('div', { class: 'row' },
      field('Size', segmented('Size', [{ value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'large', label: 'Large' }], 'medium', (v) => { style.size = SIZE_PRESETS[v as keyof typeof SIZE_PRESETS]; })),
      field('Position', segmented('Position', [{ value: 'bottom', label: 'Bottom' }, { value: 'top', label: 'Top' }], 'bottom', (v) => { style.position = v as SubStyle['position']; }))),
    h('div', { class: 'row' }, save, burn));

  const ready = () => {
    make.disabled = !loaded || !modelReady || busy;
    burn.disabled = busy || !canBurn || !cues.length;
    save.disabled = busy || !cues.length;
  };
  gate.ready.then(() => { modelReady = true; ready(); });

  const sv = singleVideo(ctx, {
    label: 'Drop a video to caption',
    onLoad: (l) => { loaded = l; cues = []; list.replaceChildren(); editor.hidden = true; refresh(); ready(); },
    onClear: () => { loaded = null; editor.hidden = true; ready(); },
  });

  /** Show the captions on the preview with a native text track. */
  function refresh() {
    sv.video.querySelectorAll('track').forEach((t) => t.remove());
    if (!cues.length) { trackSlot(null); return; }
    const track = h('track', { kind: 'captions', label: 'Captions', srclang: 'en', default: true, src: trackSlot(new Blob([toVtt(cues)], { type: 'text/vtt' })) }) as HTMLTrackElement;
    sv.video.append(track);
    track.track.mode = 'showing';
  }

  function paintList() {
    list.replaceChildren(...cues.map((c, i) => {
      const n = i + 1;
      const timeInput = (key: 'start' | 'end') => {
        const el = h('input', { class: 'input', value: showTime(c[key]), inputmode: 'decimal', 'aria-label': `Caption ${n} ${key === 'start' ? 'start' : 'end'} time`, 'data-cue-time': key }) as HTMLInputElement;
        el.addEventListener('change', () => {
          const v = parseTime(el.value);
          el.setAttribute('aria-invalid', String(v === null));
          if (v === null) { ctx.error(`Caption ${n} ${key} time is not a time. Use the form 00:00:01.500.`); return; }
          c[key] = v; el.value = showTime(v); check(); refresh();
        });
        return el;
      };
      const text = h('textarea', { class: 'textarea', rows: '2', 'aria-label': `Caption ${n} text`, 'data-cue-text': '' }) as HTMLTextAreaElement;
      text.value = c.text;
      text.addEventListener('change', () => { c.text = text.value; check(); refresh(); });
      const remove = button('Remove', () => { cues.splice(i, 1); paintList(); refresh(); ready(); }, 'ghost', { class: 'btn--sm', 'aria-label': `Remove caption ${n}` });
      return h('li', { class: 'ac-cue' }, timeInput('start'), timeInput('end'), text, remove);
    }));
  }

  const check = (): boolean => {
    const p = cueProblem(cues, loaded?.info.duration);
    ctx.error(p);
    return !p;
  };

  async function makeCaptions() {
    if (!loaded || !modelReady) return;
    const file = loaded.file;
    ctx.reset(); ctx.error(null);
    busy = true; ready();
    ctrl = new AbortController(); cancel.hidden = false;
    prog.start('Reading the sound');
    const t0 = performance.now();
    const got: Segment[] = [];
    try {
      const { pcm } = await decodePcm(file, { signal: ctrl.signal, onProgress: (p) => prog.set(p * 0.1, 'Reading the sound') });
      const language = lang.value === 'auto' ? null : lang.value;
      const r = await transcribe(pcm, language, {
        signal: ctrl.signal,
        onProgress: (p, label) => prog.set(0.1 + p * 0.9, label || 'Listening'),
        onSegments: (s) => { got.push(...s); cues = segmentsToCues(got); paintList(); editor.hidden = false; refresh(); },
      });
      cues = segmentsToCues(r.segments);
      if (!cues.length) { editor.hidden = true; ctx.error(`No speech was found in ${file.name}. Check that the video has someone talking and that its sound is not muted.`); return; }
      paintList(); refresh(); editor.hidden = false;
      ctx.statement({
        title: 'Caption statement',
        lines: [
          { label: 'File', value: file.name.length > 28 ? `${file.name.slice(0, 25)}...` : file.name },
          { label: 'Language', value: language ? languageName(language) : `${languageName(r.language)} (detected)` },
          { label: 'Model', value: WHISPER_NAME },
          { label: 'Time', value: formatDuration(performance.now() - t0) },
        ],
        total: { label: 'CAPTIONS', value: String(cues.length) },
        note: 'Made on this device. Check the words before you publish them.',
      });
      announce(`${cues.length} captions made. Check them, then save or burn them in.`);
    } catch (e) {
      if (isAbort(e)) announce('Cancelled.');
      else ctx.error(errorText(e));
    } finally { busy = false; ctrl = null; prog.hide(); cancel.hidden = true; ready(); }
  }

  function captionFiles(): File[] {
    const name = loaded!.file.name;
    return [
      new File([toSrt(cues)], renameExt(name, 'srt'), { type: 'application/x-subrip' }),
      new File([toVtt(cues)], renameExt(name, 'vtt'), { type: 'text/vtt' }),
    ];
  }

  function saveFiles() {
    if (!loaded || !cues.length) return;
    cues = tidyCues(cues);
    if (!check()) return;
    ctx.emitResult({ files: captionFiles(), summary: `${cues.length} captions as SRT and VTT.` });
    announce('Caption files ready to download.');
  }

  async function burnIn() {
    if (!loaded || !cues.length) return;
    cues = tidyCues(cues);
    if (!check()) return;
    const file = loaded.file;
    ctx.reset();
    busy = true; ready();
    ctrl = new AbortController(); cancel.hidden = false;
    prog.start('Preparing');
    const t0 = performance.now();
    try {
      const r = await runMedia<JobResult>({ kind: 'convert', file, out: 'same', suffix: '-captioned', subtitles: { cues: cues.map((c) => ({ ...c })), style: { ...style } }, video: { quality: 'high', forceTranscode: true }, audio: {} },
        { signal: ctrl.signal, onProgress: (p, lab) => prog.set(p, lab || 'Drawing captions') });
      const o = r.files[0];
      const out = new File([o.blob], o.name, { type: o.mime });
      ctx.emitResult({ files: [out, ...captionFiles()], summary: `${o.name}: ${cues.length} captions burned in, plus SRT and VTT.` });
      ctx.statement({ title: 'Caption statement', lines: [...fileLines(file, r, performance.now() - t0), { label: 'Captions', value: String(cues.length) }], total: sizeTotal(file.size, out.size) });
      announce('Captions burned in. The video is ready to download.');
    } catch (e) {
      if (isAbort(e)) announce('Cancelled.');
      else ctx.error(errorText(e));
    } finally { busy = false; ctrl = null; prog.hide(); cancel.hidden = true; ready(); }
  }

  root.classList.add('vt', 'ac');
  root.append(h('style', null, VCSS + EDITOR_CSS + STYLE), gate.el, sv.drop, sv.status, sv.notice, sv.wrap,
    h('div', { class: 'row' }, field('Language', lang)), h('div', { class: 'row' }, make, cancel), prog.el, editor);
  detectCaps().then((c) => { if (!c.webcodecs) { canBurn = false; burn.title = NO_WEBCODECS; ready(); } });
  ready();
}
