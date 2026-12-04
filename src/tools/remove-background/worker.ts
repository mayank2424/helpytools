/// <reference lib="webworker" />
/**
 * Background removal with @imgly/background-removal (AGPL, ISNet quint8 model). The model, onnxruntime-web and
 * resources.json load from HelpyTools's own /engines/imgly/ path, never from IMG.LY's CDN.
 */
import { serveModel } from '../transcribe-audio/model-serve';
import { sizeProblem } from './logic';

export interface CutIn { file: Blob; name: string }
export interface CutOut { rgba: Uint8ClampedArray; width: number; height: number }

type Imgly = typeof import('@imgly/background-removal');
let lib: Imgly | null = null;
let config: Record<string, unknown> = {};

serveModel<CutIn, CutOut>({
  async load(progress) {
    lib = await import('@imgly/background-removal');
    const seen = new Map<string, [number, number]>();
    config = {
      publicPath: `${self.location.origin}/engines/imgly/`,
      model: 'isnet_quint8',
      device: 'cpu',
      output: { format: 'image/x-rgba8' },
      progress: (key: string, cur: number, total: number) => {
        if (!key.startsWith('fetch:')) return;
        seen.set(key, [cur, total]);
        let a = 0, b = 0;
        for (const [c, t] of seen.values()) { a += c; b += t; }
        // The model is fetched first, then the runtime; both are known once started.
        progress(b ? a / Math.max(b, 56_000_000) : 0, 'Downloading the background model');
      },
    };
    await lib.preload(config);
    progress(1, 'Ready');
  },
  async run({ file, name }, progress) {
    let bmp: ImageBitmap;
    try { bmp = await createImageBitmap(file); } catch { throw new Error(`${name} could not be opened as an image. It may be damaged. Choose a PNG, JPEG or WebP picture.`); }
    const big = sizeProblem(bmp.width, bmp.height);
    const { width, height } = bmp;
    bmp.close();
    if (big) throw new Error(big);
    progress(0.1, 'Finding the subject');
    // Hand imgly a PNG-typed blob so its decoder accepts any format the browser can open.
    const png = file.type && /^image\/(png|jpeg|jpg|webp)$/.test(file.type) ? file : await toPng(file);
    const out = await lib!.removeBackground(png, { ...config, progress: (key: string, cur: number, total: number) => {
      if (key.startsWith('compute:')) progress(0.1 + 0.85 * (cur / total), 'Removing the background');
    } });
    const rgba = new Uint8ClampedArray(await out.arrayBuffer());
    if (rgba.length !== width * height * 4) throw new Error('The background model returned an unexpected size.');
    return { rgba, width, height };
  },
  transferOf: (o) => [o.rgba.buffer as ArrayBuffer],
});

async function toPng(file: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const c = new OffscreenCanvas(bmp.width, bmp.height);
  c.getContext('2d')!.drawImage(bmp, 0, 0);
  bmp.close();
  return c.convertToBlob({ type: 'image/png' });
}

