/// <reference lib="webworker" />
/**
 * 2x super-resolution with Swin2SR (lightweight x2, Apache-2.0) through @huggingface/transformers. The model is read
 * from /engines/models/Xenova/swin2SR-lightweight-x2-64/ and onnxruntime-web from /engines/ort/, never a CDN.
 * Big pictures are processed in overlapping 160 px tiles so memory stays flat.
 */
import { serveModel } from '../transcribe-audio/model-serve';
import { prepareTransformers } from '../transcribe-audio/tf-env';
import { planTiles, extractTile, placeTile, hasAlpha, outputSize, TILE, OVERLAP } from './logic';
import { SR_FILES, SR_MODEL } from './files';

export interface UpIn { file: Blob; name: string; scale: 2 | 4 }
export interface UpOut { png: Blob; width: number; height: number; srcWidth: number; srcHeight: number }

type Tf = typeof import('@huggingface/transformers');
type SrModel = (inputs: Record<string, unknown>) => Promise<{ reconstruction: { data: Float32Array; dims: number[] } }>;
let model: SrModel | null = null;
let Tensor: Tf['Tensor'] | null = null;

/** One 2x pass over RGBA pixels. */
async function pass(rgba: Uint8ClampedArray, w: number, h: number, onTile: (done: number, total: number) => void): Promise<Uint8ClampedArray> {
  const tiles = planTiles(w, h);
  const size = TILE + 2 * OVERLAP;
  const out = new Uint8ClampedArray(w * 2 * h * 2 * 4);
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    const input = new Tensor!('float32', extractTile(rgba, w, h, t.sx, t.sy, size), [1, 3, size, size]);
    const r = await model!({ pixel_values: input });
    const dims = r.reconstruction.dims;
    const outSize = dims[dims.length - 1];
    if (outSize < size * 2) throw new Error('The upscale model returned an unexpected size.');
    placeTile(out, w * 2, r.reconstruction.data, outSize, t, 2);
    onTile(i + 1, tiles.length);
  }
  return out;
}

serveModel<UpIn, UpOut>({
  async load(progress) {
    const { tf, release } = await prepareTransformers(SR_FILES, progress, 'Downloading the upscale model');
    Tensor = tf.Tensor;
    model = (await tf.AutoModelForImageToImage.from_pretrained(SR_MODEL, { dtype: 'fp32', device: 'wasm' })) as unknown as SrModel;
    release();
    progress(1, 'Ready');
  },
  async run({ file, name, scale }, progress) {
    let bmp: ImageBitmap;
    try { bmp = await createImageBitmap(file); } catch { throw new Error(`${name} could not be opened as an image. It may be damaged. Choose a PNG, JPEG or WebP picture.`); }
    const { width: w, height: h } = bmp;
    const size = outputSize(w, h, scale);
    if (size.problem) { bmp.close(); throw new Error(size.problem); }
    const c = new OffscreenCanvas(w, h);
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(bmp, 0, 0);
    let px: Uint8ClampedArray = g.getImageData(0, 0, w, h).data;
    const alpha = hasAlpha(px);
    let cw = w, ch = h;
    const passes = scale === 4 ? 2 : 1;
    // Work for each pass grows with its area: the second pass has four times the pixels.
    const weights = passes === 1 ? [1] : [0.2, 0.8];
    for (let p = 0; p < passes; p++) {
      const before = weights.slice(0, p).reduce((a, b) => a + b, 0);
      px = await pass(px, cw, ch, (d, n) => progress(before + weights[p] * (d / n), passes === 1 ? `Upscaling, tile ${d} of ${n}` : `Pass ${p + 1} of 2, tile ${d} of ${n}`));
      cw *= 2; ch *= 2;
    }
    if (alpha) {
      // The model sees colour only, so the transparency is scaled with smooth resampling and laid back on.
      const a = new OffscreenCanvas(cw, ch);
      const ag = a.getContext('2d', { willReadFrequently: true })!;
      ag.imageSmoothingQuality = 'high';
      ag.drawImage(bmp, 0, 0, cw, ch);
      const ad = ag.getImageData(0, 0, cw, ch).data;
      for (let i = 3; i < px.length; i += 4) px[i] = ad[i];
    }
    bmp.close();
    const outC = new OffscreenCanvas(cw, ch);
    outC.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(px.buffer as ArrayBuffer), cw, ch), 0, 0);
    progress(1, 'Saving the PNG');
    const png = await outC.convertToBlob({ type: 'image/png' });
    return { png, width: cw, height: ch, srcWidth: w, srcHeight: h };
  },
});
