import type { ToolMeta } from '../../kit/types';

/** Preset of Unit converter: opens on speed. */
export const meta: ToolMeta = {
  slug: 'speed-converter',
  added: '2026-12-04',
  name: 'Speed converter',
  category: 'everyday',
  base: 'unit-converter',
  preset: { cat: 'speed' },
  summary: 'Convert km/h, mph, metres per second, feet per second and knots with exact factors.',
  keywords: ['speed converter', 'kmh to mph', 'mph to kmh', 'km/h to mph', 'knots to mph', 'm/s to km/h', 'velocity converter'],
  wave: 1,
  steps: ['Type a speed.', 'Pick the units, such as km/h to mph.', 'Read the result, or see the speed in every unit in the table.'],
  faq: [
    { q: 'How many km/h is 1 mph?', a: 'Exactly 1.609344 km/h, because a mile is exactly 1,609.344 metres.' },
    { q: 'What is a knot?', a: 'One nautical mile per hour, which is 1,852 metres per hour. It is used at sea and in aviation.' },
  ],
};
