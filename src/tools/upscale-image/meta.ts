import type { ToolMeta } from '../../kit/types';
import { SR_MB } from './files';

export const meta: ToolMeta = {
  slug: 'upscale-image',
  added: '2026-12-04',
  name: 'Upscale image',
  category: 'image',
  summary: 'Enlarge a picture 2x or 4x with a super-resolution AI model that runs in your browser, sharper than plain resizing.',
  keywords: ['upscale', 'upscaler', 'enlarge image', 'increase resolution', 'super resolution', 'enhance image', 'make image bigger', 'ai upscale', '2x', '4x', 'improve quality', 'swin2sr'],
  accepts: ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp'],
  outputs: ['image/png'],
  wave: 2,
  engine: { name: 'Upscale model', approxMB: SR_MB },
  steps: [`Download the upscale model once (about ${SR_MB} MB), then drop a picture.`, 'Pick 2x, or 4x for small pictures. The output size is shown before you start.', 'Press Upscale, compare with the original, and download the PNG.'],
  faq: [
    { q: 'Which model does it use?', a: 'Swin2SR lightweight x2 (Apache 2.0 licence), an 8 MB super-resolution model, run with ONNX Runtime in your browser. 4x runs the 2x model twice.' },
    { q: 'How big can the picture be?', a: 'The result can be up to the area of 4096 by 4096 pixels (16.8 megapixels). Larger results are refused before any work starts. Big pictures take a while because the model works through them in 128 pixel tiles.' },
    { q: 'Will it fix a blurry photo?', a: 'It sharpens edges and keeps detail better than plain resizing, but it cannot recover detail that was never captured. It works best on small, clean pictures such as icons, screenshots and web images.' },
    { q: 'Is my picture uploaded?', a: 'No. The model runs on your device and the picture never leaves your browser.' },
  ],
  browsers: { needs: 'WebAssembly', note: 'Works in recent Chrome, Edge, Safari and Firefox.' },
};
