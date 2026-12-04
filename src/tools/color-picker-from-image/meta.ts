import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'color-picker-from-image',
  added: '2026-12-02',
  name: 'Colour picker from image',
  category: 'image',
  summary: 'Click or tap any point of a photo or screenshot to get its exact colour as HEX, RGB and HSL, with a magnifier and a history of picks.',
  keywords: ['color picker', 'colour picker', 'eyedropper', 'pick color from image', 'hex from image', 'get color', 'image color', 'rgb picker', 'screenshot color'],
  accepts: ['image/*', '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.heic', '.svg', '.bmp'],
  wave: 1,
  steps: ['Drop a photo or screenshot.', 'Move over the image and click, or use the arrow keys and Enter.', 'Copy the HEX, RGB or HSL value; earlier picks stay in the history.'],
  faq: [
    { q: 'Can I use it without a mouse?', a: 'Yes. Focus the image, move the marker with the arrow keys (Shift moves 10 pixels) and press Enter to pick. On a phone, touch and drag, and the magnifier shows above your finger.' },
    { q: 'Why does a picked colour differ from my design app?', a: 'Photos can carry a colour profile that your browser converts to sRGB for display. The value shown is the sRGB colour on screen, which is what web pages use.' },
    { q: 'What does averaging do?', a: 'Instead of one pixel it takes the mean of a 3 × 3 or 5 × 5 square, which avoids picking a single noisy or anti-aliased pixel.' },
  ],
};
