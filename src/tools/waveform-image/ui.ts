import type { ToolContext } from '../../kit/types';
import { h, dropZone, field, input, select, segmented, checkbox, button, progress, debounce, announce } from '../../kit/dom';
import { makeFile, baseName } from '../../kit/files';
import { formatBytes } from '../../kit/format';
import { getPeaks, isAbort } from '../convert-audio/client';
import { AUDIO_ACCEPT, formatTime } from '../convert-audio/logic';
import { peaksForView, type Peaks } from '../convert-audio/peaks';
import { toSvg, SIZES, THEMES, type Theme, type WaveStyle } from './logic';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let peaks: Peaks | null = null;
  let file: File | null = null;
  let style: WaveStyle = 'bars';
  let theme: Theme = 'paper';
  let ctrl: AbortController | null = null;
  const prog = progress();
  const size = select(SIZES.map((s) => ({ value: s.id, label: s.label })), SIZES[0].id, () => paint());
  const title = input({ value: '', maxlength: '80' });
  const barW = input({ type: 'number', min: '1', max: '40', step: '1', value: '6', inputmode: 'numeric' });
  const gap = input({ type: 'number', min: '0', max: '40', step: '1', value: '4', inputmode: 'numeric' });
  const showText = checkbox('Show title, length and helpytools.site', true, () => paint());
  const img = h('img', { alt: 'Waveform preview', style: 'width:100%;height:auto;max-height:520px;object-fit:contain' });
  let imgUrl = '';
  const barFields = h('div', { class: 'grid-2' }, field('Bar width (px)', barW), field('Gap (px)', gap));
  const opts = h('div', { class: 'stack', hidden: true },
    h('div', { class: 'preview', style: 'padding:12px' }, img),
    h('div', { class: 'panel stack' },
      h('div', { class: 'grid-2' }, field('Size', size), field('Title', title)),
      h('div', { class: 'grid-2' },
        h('div', { class: 'field' }, h('p', { class: 'label' }, 'Style'), segmented('Style', [{ value: 'bars', label: 'Bars' }, { value: 'mirror', label: 'Mirror' }, { value: 'line', label: 'Outline' }], style, (v) => { style = v as WaveStyle; barFields.hidden = style !== 'bars'; paint(); })),
        h('div', { class: 'field' }, h('p', { class: 'label' }, 'Colours'), segmented('Colours', (Object.keys(THEMES) as Theme[]).map((t) => ({ value: t, label: THEMES[t].label })), theme, (v) => { theme = v as Theme; paint(); }))),
      barFields, showText,
      h('div', { class: 'row' }, button('Save PNG and SVG', () => save(), ''))));
  const spec = () => {
    const s = SIZES.find((x) => x.id === size.value)!;
    return { w: s.w, h: s.h, theme, style, barW: Math.max(1, Math.min(40, Number(barW.value) || 6)), gap: Math.max(0, Math.min(40, Number(gap.value) || 0)), title: title.value, caption: peaks ? formatTime(peaks.duration).replace(/\.\d+$/, '') : '', showText: showText.input.checked };
  };
  const svgNow = () => toSvg(peaksForView(peaks!, 0, peaks!.duration, 2400), spec());
  function paint() {
    if (!peaks) return;
    if (imgUrl) URL.revokeObjectURL(imgUrl);
    imgUrl = URL.createObjectURL(new Blob([svgNow()], { type: 'image/svg+xml' }));
    img.src = imgUrl;
    img.alt = `Waveform of ${file?.name || 'the audio'}, ${spec().w} by ${spec().h} pixels`;
  }
  const repaint = debounce(paint, 150);
  for (const el of [title, barW, gap]) el.addEventListener('input', repaint);
  async function save() {
    if (!peaks || !file) return;
    const s = spec();
    const svg = svgNow();
    const svgFile = makeFile(svg, `${baseName(file.name)}-waveform.svg`, 'image/svg+xml');
    const im = new Image();
    const url = URL.createObjectURL(svgFile);
    try {
      await new Promise<void>((res, rej) => { im.onload = () => res(); im.onerror = () => rej(new Error('The image could not be drawn.')); im.src = url; });
      const c = document.createElement('canvas'); c.width = s.w; c.height = s.h;
      c.getContext('2d')!.drawImage(im, 0, 0, s.w, s.h);
      const png = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('PNG export failed.'))), 'image/png'));
      const pngFile = makeFile(png, `${baseName(file.name)}-waveform.png`, 'image/png');
      ctx.reset();
      ctx.emitResult({ files: [pngFile, svgFile], summary: `Waveform image, ${s.w} x ${s.h}.` });
      ctx.statement({ title: 'Waveform statement', lines: [{ label: 'Audio', value: file.name }, { label: 'Length', value: formatTime(peaks.duration) }, { label: 'Image', value: `${s.w} x ${s.h} px` }, { label: 'PNG', value: formatBytes(pngFile.size) }, { label: 'SVG', value: formatBytes(svgFile.size) }], total: { label: 'FILES', value: '2' } });
      announce('Waveform images ready.');
    } catch (e) { ctx.error(e instanceof Error ? e.message : String(e)); }
    finally { URL.revokeObjectURL(url); }
  }
  async function load(f: File) {
    ctrl?.abort(); ctrl = new AbortController();
    ctx.reset(); ctx.error(null); opts.hidden = true; peaks = null; file = f;
    prog.busy('Reading the waveform');
    try {
      peaks = await getPeaks(f, { signal: ctrl.signal, onProgress: (p, l) => prog.set(p, l || 'Reading the waveform') });
      if (!peaks.duration) throw new Error(`${f.name} has no audio in it.`);
      title.value = baseName(f.name).slice(0, 80);
      opts.hidden = false; paint();
    } catch (e) { if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e)); }
    finally { prog.hide(); }
  }
  const drop = dropZone({
    accept: AUDIO_ACCEPT, multiple: false, label: 'Drop an audio file', hint: 'MP3, WAV, M4A, OGG, Opus or FLAC. Nothing is uploaded.',
    onFiles: ([f]) => load(f),
    onReject: (bad) => ctx.error(`${bad[0].name} is not an audio file. Waveform image opens MP3, WAV, M4A, OGG, Opus and FLAC.`),
  });
  root.append(drop, prog.el, opts);
  if (ctx.initialFiles[0]) void load(ctx.initialFiles[0]);
}
