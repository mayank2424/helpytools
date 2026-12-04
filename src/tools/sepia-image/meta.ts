import type { ToolMeta } from '../../kit/types';

/**
 * Preset of the Image editor: Sepia photo filter.
 */
export const meta: ToolMeta = {
  slug: 'sepia-image',
  added: '2026-12-04',
  name: 'Sepia photo filter',
  category: 'image',
  base: 'image-editor',
  preset: { filter: 'sepia' },
  summary: 'Give a photo a warm brown, old print look with a sepia filter, then crop, adjust and export it, all in your browser.',
  keywords: ['sepia', 'vintage photo', 'old photo effect', 'brown tone', 'retro filter'],
  wave: 1,
  steps: ['Drop a photo.', 'The Sepia filter is already on. Lower Strength for a lighter tint.', 'Export as JPG, PNG or WebP.'],
  faq: [
    { q: 'Can I make the tint weaker?', a: 'Yes. The Strength slider blends between the original colours and full sepia.' },
    { q: 'Does it change the size of my photo?', a: 'No. The export keeps the full size unless you crop or resize it in the editor.' },
    { q: 'Is my photo uploaded?', a: 'No. The editor works on the photo in this tab. Nothing leaves your device.' },
  ],
};
