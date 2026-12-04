import type { ToolMeta } from '../../kit/types';

/** Preset of spreadsheet-converter: Spreadsheet converter set to CSV out. */
export const meta: ToolMeta = {
  slug: 'json-to-csv',
  added: '2026-12-04',
  name: 'JSON to CSV',
  category: 'text',
  base: 'spreadsheet-converter',
  preset: { to: 'csv' },
  summary: 'Convert a JSON array of objects into a CSV file, with every key that appears in any object as a column.',
  keywords: ['json to csv', 'convert json to csv', 'json array to csv', 'json to excel csv'],
  wave: 1,
  steps: [
    'Drop one or more .json files, or press Try an example.',
    'CSV is already picked as the output. Choose a sheet if the file has several, then press Convert.',
    'Download each CSV file, or all of them as one zip.',
  ],
  faq: [
    { q: 'What JSON shapes work?', a: 'An array of objects, an array of arrays, or an object whose values are such arrays, in which case each one becomes a separate sheet you can pick.' },
    { q: 'What happens to nested objects?', a: 'A nested object or list is written into its cell as JSON text, since CSV has no nesting. Missing keys and null values become empty cells.' },
    { q: 'Are my files uploaded?', a: 'No. They are converted with the SheetJS library in this tab. Nothing leaves your device.' },
  ],
};
