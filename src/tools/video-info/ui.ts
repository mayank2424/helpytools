import type { ToolContext } from '../../kit/types';
import { h, dropZone, button, copyButton, announce } from '../../kit/dom';
import { isAbort } from '../../kit/job';
import { probeFile, progressEta, errorText, isLegacyName, legacyOffer, CSS, formatBytes } from '../convert-video/common';
import { codecLabel, formatTimecode, dims } from '../convert-video/logic';
import type { MediaInfo, TrackInfo } from '../convert-video/jobs';
import { formatDuration } from '../../kit/format';

const kbps = (b: number | null) => (b ? `${Math.round(b / 1000).toLocaleString('en-US')} kbps` : 'unknown');

function trackRows(t: TrackInfo): [string, string][] {
  const rows: [string, string][] = [
    ['Codec', `${codecLabel(t.codec)}${t.codecString ? ` (${t.codecString})` : ''}`],
  ];
  if (t.internalCodec && t.internalCodec !== t.codecString) rows.push(['Container codec id', t.internalCodec]);
  if (t.video) {
    const v = t.video;
    rows.push(['Display size', dims(v.displayWidth, v.displayHeight)]);
    if (v.codedWidth !== v.displayWidth || v.codedHeight !== v.displayHeight) rows.push(['Coded size', dims(v.codedWidth, v.codedHeight)]);
    rows.push(['Frame rate', v.fps ? `${v.fps} fps${v.constantFps === false ? ' (variable)' : ''}` : 'unknown']);
    rows.push(['Rotation', `${v.rotation}°${v.flip ? ', flipped' : ''}`]);
    if (v.pixelAspect !== '1:1') rows.push(['Pixel aspect', v.pixelAspect]);
    rows.push(['HDR', v.hdr ? 'yes' : 'no']);
    if (v.primaries || v.transfer || v.matrix) rows.push(['Colour', [v.primaries, v.transfer, v.matrix].filter(Boolean).join(' / ') + (v.fullRange === null ? '' : v.fullRange ? ', full range' : ', limited range')]);
    if (v.alpha) rows.push(['Transparency', 'may contain alpha']);
  }
  if (t.audio) rows.push(['Sample rate', `${t.audio.sampleRate.toLocaleString('en-US')} Hz`], ['Channels', String(t.audio.channels)]);
  rows.push(['Bitrate', kbps(t.bitrate)]);
  if (t.duration !== null) rows.push(['Duration', formatTimecode(t.duration)]);
  if (t.packets) rows.push([t.type === 'video' ? 'Frames' : 'Packets', t.packets.toLocaleString('en-US')]);
  if (t.language !== 'und') rows.push(['Language', t.language]);
  if (t.name) rows.push(['Name', t.name]);
  return rows;
}

const kv = (rows: [string, string][]) => h('dl', { class: 'kv' }, rows.flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)]));

function render(i: MediaInfo): HTMLElement {
  const json = JSON.stringify(i, null, 2);
  return h('section', { class: 'panel stack', 'data-info': i.name },
    h('div', { class: 'result__head' }, h('h2', { class: 'result__title', style: 'word-break:break-all' }, i.name), copyButton(() => json, 'Copy as JSON')),
    h('div', { class: 'stat-row' },
      h('div', { class: 'stat' }, h('b', null, i.width ? dims(i.width, i.height) : 'none'), h('span', null, 'Resolution')),
      h('div', { class: 'stat' }, h('b', null, formatTimecode(i.duration)), h('span', null, 'Duration')),
      h('div', { class: 'stat' }, h('b', null, formatBytes(i.size)), h('span', null, 'Size'))),
    kv([['Container', i.container], ['MIME type', i.mime], ['Overall bitrate', kbps(i.bitrate)], ['Tracks', String(i.tracks.length)],
      ...Object.entries(i.tags).map(([k, v]) => [k[0].toUpperCase() + k.slice(1), v] as [string, string])]),
    ...i.tracks.map((t) => h('div', { class: 'stack' }, h('h3', { class: 'label' }, `Track ${t.id}: ${t.type}`), kv(trackRows(t)))));
}

export function mount(root: HTMLElement, ctx: ToolContext) {
  const out = h('div', { class: 'stack', 'aria-live': 'polite' });
  const prog = progressEta();
  const notice = h('div');
  let ctrl: AbortController | null = null;
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  const accept = ctx.meta.accepts;
  async function run(files: File[]) {
    ctx.reset(); ctx.error(null); notice.replaceChildren(); out.replaceChildren();
    ctrl = new AbortController(); cancel.hidden = false;
    prog.start('Reading');
    const t0 = performance.now();
    const infos: MediaInfo[] = [];
    try {
      for (let k = 0; k < files.length; k++) {
        prog.set(k / files.length, `Reading ${files[k].name}`);
        const i = await probeFile(files[k], true, ctrl.signal);
        infos.push(i);
        out.append(render(i));
      }
      const json = JSON.stringify(infos.length === 1 ? infos[0] : infos, null, 2);
      ctx.emitResult({ files: [new File([json], infos.length === 1 ? `${infos[0].name.replace(/\.\w+$/, '')}-info.json` : 'video-info.json', { type: 'application/json' })], summary: `Read ${infos.length} ${infos.length === 1 ? 'file' : 'files'}.` });
      const i = infos[0];
      const v = i.tracks.find((t) => t.type === 'video');
      ctx.statement({
        title: 'Video info',
        lines: [
          { label: 'File', value: i.name.length > 28 ? `${i.name.slice(0, 25)}...` : i.name },
          { label: 'Container', value: i.container },
          { label: 'Video', value: v ? `${codecLabel(i.vcodec)} ${dims(i.width, i.height)}` : 'none' },
          { label: 'Frame rate', value: i.fps ? `${i.fps} fps` : 'n/a' },
          { label: 'Sound', value: i.acodec ? codecLabel(i.acodec) : 'none' },
          { label: 'Duration', value: formatTimecode(i.duration) },
          { label: 'Time', value: formatDuration(performance.now() - t0) },
        ],
        total: { label: 'SIZE', value: formatBytes(i.size) },
        note: infos.length > 1 ? `${infos.length} files read; the first is shown here.` : undefined,
      });
      announce(`Read ${infos.length} ${infos.length === 1 ? 'file' : 'files'}.`);
    } catch (e) {
      if (!isAbort(e)) {
        ctx.error(errorText(e));
        const f = files.find((x) => errorText(e).includes(x.name));
        if (f && isLegacyName(f.name)) notice.replaceChildren(legacyOffer(f));
      }
    } finally { prog.hide(); cancel.hidden = true; ctrl = null; }
  }
  const drop = dropZone({
    accept, multiple: true, label: 'Drop videos to inspect', onFiles: (f) => run(f),
    onReject: (bad) => {
      ctx.error(`${bad[0].name} is not a format this tool reads. It reads MP4, MOV, WebM, MKV and common audio files.`);
      if (isLegacyName(bad[0].name)) notice.replaceChildren(legacyOffer(bad[0]));
    },
  });
  root.classList.add('vt');
  root.append(h('style', null, CSS), drop, h('div', { class: 'row' }, cancel), prog.el, notice, out);
  if (ctx.initialFiles.length) run(ctx.initialFiles);
}
