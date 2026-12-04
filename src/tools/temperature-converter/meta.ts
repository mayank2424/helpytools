import type { ToolMeta } from '../../kit/types';

/** Preset of Unit converter: opens on temperature. */
export const meta: ToolMeta = {
  slug: 'temperature-converter',
  added: '2026-12-04',
  name: 'Temperature converter',
  category: 'everyday',
  base: 'unit-converter',
  preset: { cat: 'temperature' },
  summary: 'Convert Celsius, Fahrenheit, Kelvin and Rankine, with the formula shown for each conversion.',
  keywords: ['temperature converter', 'celsius to fahrenheit', 'fahrenheit to celsius', 'c to f', 'f to c', 'kelvin to celsius', 'degrees converter'],
  wave: 1,
  steps: ['Type a temperature.', 'Pick the scale it is in and the one you want, such as Celsius to Fahrenheit.', 'Read the result and the formula used, or see every scale in the table.'],
  faq: [
    { q: 'What is the formula for Celsius to Fahrenheit?', a: 'Multiply by 9/5 and add 32. So 37 °C is 98.6 °F. The page shows the formula for whichever pair you pick.' },
    { q: 'Why does it refuse some negative numbers?', a: 'Nothing can be colder than absolute zero: 0 K, which is -273.15 °C or -459.67 °F. Values below that are not real temperatures, so the page says so instead of converting.' },
  ],
};
