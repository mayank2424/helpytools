import type { ToolContext } from '../../kit/types';
import { h, field, segmented, select, input, button } from '../../kit/dom';
import { batchTool, detectCaps, NO_WEBCODECS, probeFile, formatBytes } from '../convert-video/common';
import { bitrateForTargetSize, bitrateForQuality, estimateBytes, scaleToShortSide, suggestShortSide } from '../convert-video/logic';
import type { MediaInfo, VCodec } from '../convert-video/jobs';

type Mode = 'quality' | 'size';
const LEVEL_KBPS = { keep: 128_000, lower: 96_000, remove: 0 } as const;

/** PRESET keys: `size` (a target size in MB, 0.5 to 10000; starts in "Target file size" mode with that size). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  const presetMB = Number(ctx.preset.size);
  const hasSize = Number.isFinite(presetMB) && presetMB >= 0.5 && presetMB <= 10_000;
  let mode: Mode = hasSize ? 'size' : 'quality';
  let level: 'high' | 'medium' | 'low' | 'very-low' = 'medium';
  let targetMB = hasSize ? presetMB : 10;
  let cap = 'auto';
  let fps = 'orig';
  let sound: keyof typeof LEVEL_KBPS = 'keep';
  let codec: VCodec = 'avc';
  let ok = true;
  let first: MediaInfo | null = null;
  const infoCache = new Map<File, MediaInfo>();
  const estimate = h('p', { class: 'notice', 'aria-live': 'polite', 'data-estimate': '' }, 'Drop a video to see an estimate.');

  const sizeInput = input({ type: 'number', min: '0.5', step: '0.5', value: String(targetMB), inputmode: 'decimal', class: 'input vt-num' }) as HTMLInputElement;
  sizeInput.addEventListener('input', () => { targetMB = Number(sizeInput.value) || 0; update(); });
  const chips = h('div', { class: 'vt-chips' }, [8, 10, 25, 50, 100].map((mb) => button(`${mb} MB`, () => { targetMB = mb; sizeInput.value = String(mb); update(); }, 'ghost', { class: 'btn--sm' })));
  const sizeBox = h('div', { class: 'stack', hidden: mode !== 'size' },
    field('Target size (MB)', sizeInput, 'Pick the limit you need, for example your chat app’s or email provider’s attachment limit. 1 MB = 1,000,000 bytes.'),
    chips);
  const qualityBox = h('div', { hidden: mode !== 'quality' }, field('Quality', segmented('Quality', [
    { value: 'high', label: 'High' }, { value: 'medium', label: 'Medium' }, { value: 'low', label: 'Small' }, { value: 'very-low', label: 'Smallest' },
  ], level, (v) => { level = v as typeof level; update(); })));
  const capSel = select([{ value: 'auto', label: 'Original (or automatic for target size)' }, { value: '1080', label: '1080p' }, { value: '720', label: '720p' }, { value: '480', label: '480p' }, { value: '360', label: '360p' }], cap, (v) => { cap = v; update(); });
  const fpsSel = select([{ value: 'orig', label: 'Original' }, { value: '30', label: '30 fps' }, { value: '24', label: '24 fps' }, { value: '15', label: '15 fps' }], fps, (v) => { fps = v; update(); });
  const codecSlot = h('div');
  const options = h('div', { class: 'panel vt-opts' },
    field('Compress by', segmented('Compress by', [{ value: 'quality', label: 'Quality' }, { value: 'size', label: 'Target file size' }], mode, (v) => {
      mode = v as Mode; sizeBox.hidden = mode !== 'size'; qualityBox.hidden = mode !== 'quality'; update();
    })),
    qualityBox, sizeBox,
    h('div', { class: 'grid-3' }, field('Maximum resolution', capSel), field('Frame rate', fpsSel),
      field('Sound', select([{ value: 'keep', label: 'Keep' }, { value: 'lower', label: 'Lower quality (96 kbps)' }, { value: 'remove', label: 'Remove' }], sound, (v) => { sound = v as typeof sound; update(); }))),
    codecSlot, estimate);

  /** Plan for one file: output size, bitrate and resolution. */
  function plan(info: MediaInfo) {
    const aBits = info.acodec ? LEVEL_KBPS[sound] : 0;
    const rate = fps === 'orig' ? info.fps || 30 : Math.min(Number(fps), info.fps || 60);
    let short = cap === 'auto' ? Math.min(info.width, info.height) : Number(cap);
    if (mode === 'size') {
      const p = bitrateForTargetSize(targetMB * 1e6, info.duration, aBits);
      if (cap === 'auto') short = Math.min(short, suggestShortSide(p.videoBitrate, info.width / info.height, rate));
      const d = scaleToShortSide(info.width, info.height, short);
      return { ...d, rate, videoBitrate: p.videoBitrate, tooSmall: p.tooSmall, minBytes: p.minBytes, bytes: Math.min(targetMB * 1e6, estimateBytes(p.videoBitrate, aBits, info.duration)) };
    }
    const d = scaleToShortSide(info.width, info.height, short);
    const vb = bitrateForQuality(d.width, d.height, rate, level, codec);
    return { ...d, rate, videoBitrate: vb, tooSmall: false, minBytes: 0, bytes: estimateBytes(vb, aBits, info.duration) };
  }

  function update() {
    if (!first) return;
    const p = plan(first);
    if (mode === 'size' && !(targetMB > 0)) { estimate.textContent = 'Type a target size in MB.'; return; }
    const parts = [`${first.name}: ${formatBytes(first.size)} now. Estimated result: about ${formatBytes(p.bytes)} at ${p.width}x${p.height}.`];
    if (mode === 'quality') parts.push('This is a rough estimate; the real size depends on the picture.');
    if (p.tooSmall) parts.push(`That target is very small for ${Math.round(first.duration)} s of video, so the picture will be poor. About ${formatBytes(p.minBytes)} is the least that still looks usable.`);
    if (p.bytes >= first.size) parts.push('This may not make the file smaller than the original.');
    estimate.textContent = parts.join(' ');
  }

  async function infoFor(file: File) {
    let i = infoCache.get(file);
    if (!i) { i = await probeFile(file); infoCache.set(file, i); }
    return i;
  }

  const tool = batchTool(root, ctx, {
    dropLabel: 'Drop videos to compress', runLabel: 'Compress', title: 'Compression statement', options,
    ready: () => ok,
    onFiles: (files) => {
      first = null;
      if (!files.length) { estimate.textContent = 'Drop a video to see an estimate.'; return; }
      estimate.textContent = 'Reading the video';
      infoFor(files[0]).then((i) => { first = i; update(); }).catch((e) => { estimate.textContent = ''; ctx.error(e instanceof Error ? e.message : String(e)); });
    },
    job: async (file) => {
      if (mode === 'size' && !(targetMB > 0)) throw new Error('Type a target size in MB, for example 10.');
      const info = await infoFor(file);
      const p = plan(info);
      const resize = p.width !== info.width || p.height !== info.height;
      return {
        kind: 'convert', file, out: codec === 'avc' ? 'mp4' : 'webm', suffix: '-compressed',
        video: {
          codec, width: resize ? p.width : undefined, height: resize ? p.height : undefined,
          frameRate: fps === 'orig' ? undefined : p.rate, forceTranscode: true,
          ...(mode === 'size' ? { bitrate: p.videoBitrate } : { quality: level }),
        },
        audio: sound === 'remove' ? { discard: true } : sound === 'lower' ? { bitrate: 96_000, forceTranscode: true } : {},
        targetBytes: mode === 'size' ? targetMB * 1e6 : undefined,
      };
    },
    check: (src, r) => {
      const out = r.files[0]?.blob.size || 0;
      if (out >= src.size) return `${r.files[0].name} came out larger than the original (${formatBytes(out)} against ${formatBytes(src.size)}). The original is already efficiently compressed: keep it, or choose a lower resolution or quality.`;
      if (mode === 'size' && out > targetMB * 1e6) return `${r.files[0].name} is ${formatBytes(out - targetMB * 1e6)} over the ${targetMB} MB target. Try a lower resolution.`;
      return null;
    },
    note: () => (mode === 'size' ? `Target size: ${targetMB} MB.` : undefined),
  });
  detectCaps().then((caps) => {
    if (!caps.webcodecs || !caps.video.avc && !caps.video.vp9) { ok = false; ctx.error(NO_WEBCODECS); tool.refresh(); return; }
    const opts = [{ value: 'avc', label: 'MP4 (H.264), plays everywhere' }, { value: 'vp9', label: 'WebM (VP9), smaller' }].filter((o) => caps.video[o.value as VCodec]);
    codec = opts[0].value as VCodec;
    codecSlot.replaceChildren(field('Format', segmented('Format', opts, codec, (v) => { codec = v as VCodec; update(); })));
    tool.refresh();
  });
}
