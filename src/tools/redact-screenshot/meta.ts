import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Blur or pixelate part of an image: pixelate, strength 70 (the base tool advises 60 or more for small text).
 */
export const meta: ToolMeta = {
  slug: 'redact-screenshot',
  added: '2026-12-04',
  name: 'Redact a screenshot',
  category: 'image',
  base: 'blur-image',
  preset: { mode: 'pixelate', strength: 70 },
  summary: 'Hide names, emails, card numbers and other details in a screenshot by pixelating the areas you drag over, before you share it.',
  keywords: ['redact screenshot', 'hide text in screenshot', 'censor screenshot', 'pixelate text', 'hide email', 'blur sensitive info'],
  wave: 1,
  steps: ['Drop one or more screenshots.', 'Drag over each detail to hide. Pixelate at strength 70 is already set.', 'Save, then download each image or all as one zip.'],
  faq: [
    { q: 'Can someone undo the pixelation?', a: 'The area is rebuilt from blocks of one averaged colour each, so detail smaller than a block is not in the file. Keep the strength high for short text such as a code or a number.' },
    { q: 'Is there a solid black box?', a: 'Not in this tool. Pixelate at a high strength hides text, and the original pixels of the area are not kept in the saved file.' },
    { q: 'Does it keep the screenshot sharp elsewhere?', a: 'Yes. Only the areas you mark change. A PNG stays a PNG unless you pick another format.' },
    { q: 'Is my screenshot uploaded?', a: 'No. Everything happens in this tab. Nothing leaves your device.' },
  ],
};
