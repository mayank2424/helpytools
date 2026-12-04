import type { ToolMeta } from '../../kit/types';

/** Preset of Unit converter: opens on energy. */
export const meta: ToolMeta = {
  slug: 'energy-converter',
  added: '2026-12-04',
  name: 'Energy converter',
  category: 'everyday',
  base: 'unit-converter',
  preset: { cat: 'energy' },
  summary: 'Convert food calories, kilojoules, joules, kilowatt hours, BTU and electronvolts with exact factors.',
  keywords: ['energy converter', 'kcal to kj', 'kj to kcal', 'calories to joules', 'kwh to joules', 'btu to kwh', 'joules converter'],
  wave: 1,
  steps: ['Type an amount of energy.', 'Pick the units, such as kcal to kJ.', 'Read the result, or see the amount in every unit in the table.'],
  faq: [
    { q: 'Is a food Calorie the same as a kilocalorie?', a: 'Yes. The Calorie on food labels is a kilocalorie, 4,184 joules (thermochemical), so 2,000 kcal is 8,368 kJ.' },
    { q: 'How many joules are in a kilowatt hour?', a: 'Exactly 3,600,000. A watt is one joule per second and an hour has 3,600 seconds.' },
  ],
};
