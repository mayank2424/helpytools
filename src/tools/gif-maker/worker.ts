/// <reference lib="webworker" />
/** Encodes frames (RGBA pixels drawn on the page) into an animated GIF with gifenc, or an animated WebP. */
import { expose } from '../../kit/worker-side';
import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import { buildAnimatedWebp } from '../video-to-gif/logic';
import { delayCs } from './logic';

export interface GifMakeJob {
  frames: ArrayBuffer[];
  width: number;
  height: number;
  delaysMs: number[];
  format: 'gif' | 'webp';
  /** GIF repeat: 0 forever, -1 once, n more times. */
  gifRepeat: number;
  /** WebP loop count: 0 forever. */
  webpLoop: number;
  transparent: boolean;
}

export interface GifMakeResult { bytes: Uint8Array; frames: number }

expose<GifMakeJob, GifMakeResult>(async (job, progress) => {
  const { width: w, height: h } = job;
  const n = job.frames.length;
  if (!n) throw new Error('Add at least one image.');
  if (job.format === 'webp') {
    const canvas = new OffscreenCanvas(w, h);
    const g = canvas.getContext('2d')!;
    const stills: { webp: Uint8Array; durationMs: number }[] = [];
    for (let i = 0; i < n; i++) {
      progress(i / n, `Frame ${i + 1} of ${n}`);
      g.clearRect(0, 0, w, h);
      g.putImageData(new ImageData(new Uint8ClampedArray(job.frames[i]), w, h), 0, 0);
      const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.85 });
      if (blob.type !== 'image/webp') throw new Error("This browser can't encode WebP images, so animated WebP is not available here. Choose GIF instead.");
      stills.push({ webp: new Uint8Array(await blob.arrayBuffer()), durationMs: delayCs(job.delaysMs[i]) * 10 });
    }
    return { bytes: buildAnimatedWebp(stills, w, h, job.webpLoop), frames: n };
  }
  const enc = GIFEncoder();
  for (let i = 0; i < n; i++) {
    progress(i / n, `Frame ${i + 1} of ${n}`);
    const rgba = new Uint8ClampedArray(job.frames[i]);
    const delay = delayCs(job.delaysMs[i]) * 10;
    if (job.transparent) {
      const palette = quantize(rgba, 256, { format: 'rgba4444', oneBitAlpha: true });
      const index = applyPalette(rgba, palette, 'rgba4444');
      let ti = palette.findIndex((c) => c[3] === 0);
      if (ti < 0) ti = 0;
      enc.writeFrame(index, w, h, { palette, delay, repeat: job.gifRepeat, transparent: palette.some((c) => c[3] === 0), transparentIndex: ti, dispose: 2 });
    } else {
      const palette = quantize(rgba, 256, { format: 'rgb565' });
      const index = applyPalette(rgba, palette, 'rgb565');
      enc.writeFrame(index, w, h, { palette, delay, repeat: job.gifRepeat });
    }
  }
  enc.finish();
  progress(1, 'Done');
  return { bytes: enc.bytes(), frames: n };
}, (r) => [r.bytes.buffer as ArrayBuffer]);
