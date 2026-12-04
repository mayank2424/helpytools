import type { ToolMeta } from '../../kit/types';

/** Preset of Unit converter: opens on area. */
export const meta: ToolMeta = {
  slug: 'area-converter',
  added: '2026-12-04',
  name: 'Area converter',
  category: 'everyday',
  base: 'unit-converter',
  preset: { cat: 'area' },
  summary: 'Convert square metres, square feet, acres, hectares, square miles and more, for floor plans and land.',
  keywords: ['area converter', 'square feet to square meters', 'sq ft to m2', 'acres to hectares', 'hectares to acres', 'm2 to sq ft', 'land area'],
  wave: 1,
  steps: ['Type an area.', 'Pick the units, such as square metres to square feet.', 'Read the result, or see the area in every unit in the table.'],
  faq: [
    { q: 'How many square feet are in a square metre?', a: 'About 10.764. A square foot is exactly 0.09290304 square metres, because a foot is exactly 0.3048 m.' },
    { q: 'How big is an acre compared with a hectare?', a: 'A hectare is 10,000 square metres. An acre is 4,046.8564224 square metres, so a hectare is about 2.47 acres.' },
  ],
};
