import type { ToolMeta } from '../../kit/types';

/** Preset of Unit converter: opens on length. */
export const meta: ToolMeta = {
  slug: 'length-converter',
  added: '2026-12-04',
  name: 'Length converter',
  category: 'everyday',
  base: 'unit-converter',
  preset: { cat: 'length' },
  summary: 'Convert between kilometres, miles, metres, feet, inches, centimetres, yards and nautical miles with exact factors.',
  keywords: ['length converter', 'km to miles', 'miles to km', 'feet to meters', 'cm to inches', 'inches to cm', 'meters to feet', 'distance converter'],
  wave: 1,
  steps: ['Type the length you have.', 'Pick the unit it is in and the unit you want, such as feet to metres.', 'Read the answer, or see the same length in every unit in the table.'],
  faq: [
    { q: 'How exact is inches to centimetres?', a: 'Exact. Since 1959 the inch is defined as 2.54 cm, the foot as 0.3048 m and the mile as 1,609.344 m, and those are the factors used here.' },
    { q: 'What is a nautical mile?', a: 'It is used at sea and in the air and is defined as exactly 1,852 metres, a little longer than a land mile.' },
    { q: 'Is anything sent to a server?', a: 'No. The conversion runs in this page.' },
  ],
};
