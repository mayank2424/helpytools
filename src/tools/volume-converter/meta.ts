import type { ToolMeta } from '../../kit/types';

/** Preset of Unit converter: opens on volume. */
export const meta: ToolMeta = {
  slug: 'volume-converter',
  added: '2026-12-04',
  name: 'Volume converter',
  category: 'everyday',
  base: 'unit-converter',
  preset: { cat: 'volume' },
  summary: 'Convert litres, millilitres, cubic metres, cubic feet and US or imperial gallons, pints and fluid ounces.',
  keywords: ['volume converter', 'liters to gallons', 'gallons to liters', 'ml to oz', 'cubic feet to liters', 'imperial gallon', 'capacity converter'],
  wave: 1,
  steps: ['Type a volume.', 'Pick the units, such as litres to US gallons.', 'Read the result, or see the volume in every unit in the table.'],
  faq: [
    { q: 'Why are there two kinds of gallon?', a: 'The US gallon is exactly 3.785411784 litres and the imperial (UK) gallon is exactly 4.54609 litres. Pints and fluid ounces differ in the same way, so both are listed with their names.' },
    { q: 'Is a millilitre the same as a cubic centimetre?', a: 'Yes. 1 mL is exactly 1 cm³, and 1 litre is 1,000 cm³.' },
  ],
};
