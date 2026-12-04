import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'gradient-generator',
  added: '2026-12-02',
  name: 'CSS gradient generator',
  category: 'dev',
  summary: 'Build linear and radial CSS gradients with as many colour stops as you like, preview them live and copy the CSS.',
  keywords: ['css gradient', 'gradient generator', 'linear gradient', 'radial gradient', 'background gradient', 'color stops', 'css background', 'gradient maker', 'linear-gradient'],
  wave: 1,
  steps: [
    'Choose linear or radial and set the angle or the shape and position.',
    'Add, remove, reorder and recolour the stops. The preview updates as you go.',
    'Copy the CSS line and paste it into your stylesheet.',
  ],
  faq: [
    { q: 'Which browsers support these gradients?', a: 'linear-gradient() and radial-gradient() with this syntax work in every current browser, including Safari, Chrome, Edge and Firefox, without prefixes.' },
    { q: 'Can I use transparent stops?', a: 'Yes. Type a colour with alpha, like #00000000, rgba(0, 0, 0, 0.3) or transparent. The output keeps the alpha as an 8 digit hex code.' },
    { q: 'What does the angle mean?', a: 'For linear gradients 0deg runs bottom to top, 90deg left to right and 180deg top to bottom, as defined by CSS.' },
  ],
};
