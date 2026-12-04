import type { ToolMeta } from '../../kit/types';

/** Preset of Unit converter: opens on pressure. */
export const meta: ToolMeta = {
  slug: 'pressure-converter',
  added: '2026-12-04',
  name: 'Pressure converter',
  category: 'everyday',
  base: 'unit-converter',
  preset: { cat: 'pressure' },
  summary: 'Convert bar, psi, kPa, atmospheres, mmHg, inHg, hPa and pascals, for tyres, weather and gauges.',
  keywords: ['pressure converter', 'bar to psi', 'psi to bar', 'kpa to psi', 'psi to kpa', 'mmhg to kpa', 'hpa to inhg', 'tyre pressure'],
  wave: 1,
  steps: ['Type a pressure.', 'Pick the units, such as bar to psi.', 'Read the result, or see the pressure in every unit in the table.'],
  faq: [
    { q: 'How many psi is 1 bar?', a: 'About 14.504 psi. A bar is exactly 100,000 pascals, and psi is worked out from the exact pound and inch with standard gravity.' },
    { q: 'Is a hectopascal the same as a millibar?', a: 'Yes. Both are exactly 100 pascals, which is why weather maps can use either one.' },
  ],
};
