import type { ToolContext } from '../../kit/types';
import { h, field, segmented, button, textarea, checkbox, dropZone, announce, debounce } from '../../kit/dom';
import { readText } from '../../kit/files';
import { isAbort } from '../../kit/job';
import { CSS, runMedia, progressEta, errorText, detectCaps, NO_WEBCODECS, fileLines, sizeTotal } from '../convert-video/common';
import { EDITOR_CSS, singleVideo, followVideo, type Loaded } from '../convert-video/editor';
import type { JobResult } from '../convert-video/jobs';
import { parseSubtitles, cueAt, SIZE_PRESETS, type Cue, type SubStyle } from './logic';

const STYLE = `
.bs .bs-stage{position:relative;margin:0 auto;border-radius:8px;overflow:hidden;background:#000}
.bs .bs-stage video{display:block;width:100%;height:auto}
.bs .bs-cue{position:absolute;left:7%;right:7%;text-align:center;font-weight:600;line-height:1.25;pointer-events:none;white-space:pre-line;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.bs .bs-cue span{padding:.05em .35em;box-decoration-break:clone;-webkit-box-decoration-break:clone}
.bs .bs-cue[data-box="1"] span{background:rgba(0,0,0,.72)}
.bs .bs-cue[data-box="0"] span{text-shadow:0 0 3px #000,0 0 3px #000,0 0 2px #000}
.bs .bs-subs{min-height:120px}
.bs .bs-h{font-size:16px;margin:10px 0 -4px}
`;

const COLORS = [{ value: '#FFFFFF', label: 'White' }, { value: '#FFE45C', label: 'Yellow' }];

export function mount(root: HTMLElement, ctx: ToolContext) {
  let loaded: Loaded | null = null;
  let cues: Cue[] = [];
  let ok = true;
  const style: SubStyle = { size: SIZE_PRESETS.medium, position: 'bottom', box: true, color: '#FFFFFF' };

  const stage = h('div', { class: 'bs-stage' });
  const cueEl = h('div', { class: 'bs-cue', 'aria-hidden': 'true', 'data-box': '1' });
  const subsStatus = h('p', { class: 'vt-muted', role: 'status', 'data-subs-status': '' });
  const subsText = textarea({ class: 'textarea bs-subs', rows: '6', placeholder: '1\n00:00:01,000 --> 00:00:03,500\nHello there', 'data-subs-text': '' });
  const editor = h('div', { class: 'stack', hidden: true });
  const prog = progressEta();
  let ctrl: AbortController | null = null;
  const go = button('Burn subtitles', () => run(), '', { disabled: true });
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });

  const ready = () => { go.disabled = !(loaded && cues.length && ok); };

  function paintCue(t: number) {
    const c = cueAt(cues, t);
    if (!c || !loaded) { cueEl.replaceChildren(); return; }
    const hPx = stage.clientHeight || 1;
    cueEl.style.fontSize = `${Math.max(9, hPx * style.size)}px`;
    cueEl.style.color = style.color;
    cueEl.dataset.box = style.box ? '1' : '0';
    cueEl.style.top = style.position === 'top' ? '6%' : '';
    cueEl.style.bottom = style.position === 'bottom' ? '6%' : '';
    cueEl.replaceChildren(h('span', null, c.text));
  }

  function setSubs(text: string, from: string) {
    if (!text.trim()) { cues = []; subsStatus.textContent = ''; ready(); return; }
    try {
      cues = parseSubtitles(text);
      const last = cues[cues.length - 1];
      subsStatus.textContent = `${cues.length} ${cues.length === 1 ? 'subtitle' : 'subtitles'} from ${from}, ending at ${Math.floor(last.end / 60)}:${String(Math.floor(last.end % 60)).padStart(2, '0')}.`;
      ctx.error(null);
      if (loaded && last.start > loaded.info.duration) ctx.error(`These subtitles start after the video ends (${Math.round(loaded.info.duration)} s). Check that you picked the right file.`);
    } catch (e) {
      cues = [];
      subsStatus.textContent = '';
      ctx.error(e instanceof Error ? e.message : String(e));
    }
    paintCue(sv.video.currentTime);
    ready();
  }

  const subsDrop = dropZone({
    accept: ['.srt', '.vtt', 'text/vtt', 'application/x-subrip'],
    label: 'Drop the .srt or .vtt file',
    hint: 'or click to choose, or paste the subtitles below.',
    onFiles: async (f) => { const text = await readText(f[0]); subsText.value = text; setSubs(text, f[0].name); },
    onReject: (bad) => ctx.error(`${bad[0].name} is not a subtitle file. It takes .srt or .vtt files.`),
  });
  subsText.addEventListener('input', debounce(() => setSubs(subsText.value, 'the text box'), 250));

  const sv = singleVideo(ctx, {
    label: 'Drop a video to add subtitles to',
    onLoad: (l) => {
      loaded = l;
      stage.replaceChildren(sv.video, cueEl);
      stage.style.width = `min(100%, ${Math.round(440 * (l.info.width / l.info.height))}px)`;
      sv.wrap.hidden = true;
      editor.hidden = false;
      // A subtitle file can travel with the video (from the tray or a multi-file drop).
      const sub = ctx.initialFiles.find((f) => /\.(srt|vtt)$/i.test(f.name));
      if (sub && !cues.length) readText(sub).then((t) => { subsText.value = t; setSubs(t, sub.name); });
      paintCue(0);
      ready();
    },
    onClear: () => { loaded = null; editor.hidden = true; ready(); },
  });
  followVideo(sv.video, paintCue);
  new ResizeObserver(() => paintCue(sv.video.currentTime)).observe(stage);

  async function run() {
    if (!loaded || !cues.length) return;
    ctx.reset(); ctx.error(null);
    ctrl = new AbortController(); cancel.hidden = false; go.disabled = true;
    prog.start('Preparing');
    const t0 = performance.now();
    try {
      const file = loaded.file;
      const r = await runMedia<JobResult>({ kind: 'convert', file, out: 'same', suffix: '-subtitled', subtitles: { cues, style: { ...style } }, video: { quality: 'high', forceTranscode: true }, audio: {} },
        { signal: ctrl.signal, onProgress: (p, lab) => prog.set(p, lab || 'Drawing subtitles') });
      const o = r.files[0];
      const out = new File([o.blob], o.name, { type: o.mime });
      ctx.emitResult({ files: [out], summary: `${o.name}: ${cues.length} subtitles burned in.` });
      ctx.statement({ title: 'Subtitle statement', lines: [...fileLines(file, r, performance.now() - t0), { label: 'Subtitles', value: String(cues.length) }], total: sizeTotal(file.size, out.size) });
      announce('Subtitles burned in. The video is ready to download.');
    } catch (e) {
      if (!isAbort(e)) ctx.error(errorText(e));
    } finally { prog.hide(); cancel.hidden = true; ctrl = null; ready(); }
  }

  const repaint = () => paintCue(sv.video.currentTime);
  editor.append(
    stage,
    h('h3', { class: 'bs-h' }, 'Subtitles'),
    subsDrop, field('Or paste SRT or VTT text', subsText), subsStatus,
    h('h3', { class: 'bs-h' }, 'Look'),
    h('div', { class: 'row' },
      field('Size', segmented('Size', [{ value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'large', label: 'Large' }], 'medium', (v) => { style.size = SIZE_PRESETS[v as keyof typeof SIZE_PRESETS]; repaint(); })),
      field('Position', segmented('Position', [{ value: 'bottom', label: 'Bottom' }, { value: 'top', label: 'Top' }], 'bottom', (v) => { style.position = v as SubStyle['position']; repaint(); })),
      field('Colour', segmented('Colour', COLORS, style.color, (v) => { style.color = v; repaint(); }))),
    checkbox('Dark box behind the words (easier to read on busy video)', true, (v) => { style.box = v; repaint(); }));
  root.classList.add('vt', 'bs');
  root.append(h('style', null, CSS + EDITOR_CSS + STYLE), sv.drop, sv.status, sv.notice, editor, h('div', { class: 'row' }, go, cancel), prog.el);
  detectCaps().then((c) => { if (!c.webcodecs) { ok = false; ready(); ctx.error(NO_WEBCODECS); } });
}
