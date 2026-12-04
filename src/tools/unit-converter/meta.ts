import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'unit-converter',
  added: '2026-12-02',
  name: 'Unit converter',
  category: 'everyday',
  summary: 'Convert length, area, volume, weight, temperature, speed, time, data size, pressure, energy and cooking measures with exact factors.',
  keywords: ['convert units', 'metric to imperial', 'km to miles', 'kg to lbs', 'celsius to fahrenheit', 'gb to gib', 'cups to ml', 'psi to bar', 'feet to meters', 'measurement converter'],
  wave: 1,
  steps: [
    'Pick what you are converting, such as length or temperature.',
    'Type a value and choose the units to convert from and to.',
    'Read the result, or compare it in every unit in the table below.',
  ],
  faq: [
    { q: 'How accurate are the conversions?', a: 'They use the exact definitions from SI and NIST, such as 1 inch = 0.0254 m, 1 pound = 0.45359237 kg and 1 US gallon = 3.785411784 litres. Results are shown to 10 significant digits.' },
    { q: 'Why is a 500 GB drive shown as 465 GB on my computer?', a: 'Drive makers use decimal gigabytes (1 GB = 1,000,000,000 bytes) while some systems count in binary units (1 GiB = 1,073,741,824 bytes). 500 GB is about 465.66 GiB. Both are listed here, clearly labelled.' },
    { q: 'Which cup and tablespoon does it use?', a: 'Both kinds are listed: US cups (236.59 mL) and tablespoons (14.79 mL), metric cups (250 mL) and tablespoons (15 mL), and the 20 mL Australian tablespoon.' },
  ],
};
