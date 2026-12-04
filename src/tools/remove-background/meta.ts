import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'remove-background',
  added: '2026-12-04',
  name: 'Remove background',
  category: 'image',
  summary: 'Cut the subject out of a photo with an AI model that runs in your browser, then save a transparent PNG or put it on a solid colour.',
  keywords: ['remove background', 'background remover', 'remove bg', 'transparent background', 'cut out', 'cutout', 'erase background', 'product photo', 'png transparent', 'white background', 'delete background'],
  accepts: ['image/png', 'image/jpeg', 'image/webp', '.png', '.jpg', '.jpeg', '.webp'],
  outputs: ['image/png'],
  wave: 2,
  engine: { name: 'Background model', approxMB: 56 },
  steps: ['Download the background model once (about 56 MB), then drop a photo.', 'Wait a few seconds while the subject is found. Drag the slider to compare before and after.', 'Keep it transparent or pick a background colour, then download the PNG.'],
  faq: [
    { q: 'Is my photo uploaded?', a: 'No. The model runs in your browser, so the photo never leaves your device.' },
    { q: 'Which model does it use?', a: 'IMG.LY\'s open source background removal (AGPL licence) with its smallest model, ISNet quantised to 8 bits. It is a 44 MB model plus the 12 MB ONNX runtime, downloaded once from HelpyTools.' },
    { q: 'What works best?', a: 'A clear subject such as a person, a product or a pet, standing out from the background. Fine hair, glass and objects the same colour as the background can come out rough.' },
    { q: 'Is there a size limit?', a: 'Pictures up to 40 megapixels. The model looks at a 1024 by 1024 version and the mask is scaled back up, so the output keeps the original size.' },
  ],
  browsers: { needs: 'WebAssembly', note: 'Works in recent Chrome, Edge, Safari and Firefox.' },
};
