import type { ToolMeta } from '../../kit/types';

/** Preset of Unit converter: opens on weight. */
export const meta: ToolMeta = {
  slug: 'weight-converter',
  added: '2026-12-04',
  name: 'Weight converter',
  category: 'everyday',
  base: 'unit-converter',
  preset: { cat: 'weight' },
  summary: 'Convert kilograms, pounds, ounces, grams, stones, tonnes, carats and troy ounces with the exact legal factors.',
  keywords: ['weight converter', 'kg to lbs', 'lbs to kg', 'pounds to kilograms', 'grams to ounces', 'stone to kg', 'mass converter'],
  wave: 1,
  steps: ['Type the weight you have.', 'Pick the units to convert from and to, such as kilograms to pounds.', 'Read the result, or compare it in every unit in the table.'],
  faq: [
    { q: 'How many kilograms is a pound?', a: 'Exactly 0.45359237 kg, the international definition of the pound. An ounce is a sixteenth of that and a stone is 14 pounds.' },
    { q: 'Is a troy ounce the same as an ounce?', a: 'No. A troy ounce, used for gold and silver, is 31.1034768 grams, heavier than the everyday ounce of about 28.35 grams. Both are listed.' },
    { q: 'Which ton is used?', a: 'Three are listed separately: the metric tonne (1,000 kg), the US short ton (2,000 lb) and the imperial long ton (2,240 lb).' },
  ],
};
