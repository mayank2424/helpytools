import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'image-color-palette',
  added: '2026-12-02',
  name: 'Image colour palette',
  category: 'image',
  summary: 'Pull the dominant colours out of any photo or design with k-means, and copy them as HEX, RGB, HSL, CSS variables, Tailwind or JSON.',
  keywords: ['palette', 'color palette', 'colour palette', 'dominant colors', 'extract colors', 'color scheme', 'hex codes', 'tailwind colors', 'css variables', 'palette generator', 'colours from image'],
  accepts: ['image/*', '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.heic', '.svg', '.bmp'],
  wave: 1,
  steps: ['Drop a photo, screenshot or design.', 'Choose how many colours you want.', 'Copy any swatch, or the whole palette as CSS, Tailwind or JSON.'],
  faq: [
    { q: 'How are the colours chosen?', a: 'Pixels are sampled and grouped with k-means clustering, so each colour is the average of a group of similar pixels. They are sorted by how much of the image they cover, shown as a percentage.' },
    { q: 'Why does the palette not include a tiny accent colour?', a: 'Small areas lose out to large ones. Ask for more colours to let small but distinct groups appear.' },
    { q: 'Are transparent areas counted?', a: 'No. Pixels that are more than half transparent are ignored.' },
  ],
};
