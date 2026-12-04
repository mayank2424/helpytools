import type { ToolMeta } from '../../kit/types';

/** Preset of spreadsheet-converter: Spreadsheet converter set to JSON out. */
export const meta: ToolMeta = {
  slug: 'csv-to-json',
  added: '2026-12-04',
  name: 'CSV to JSON',
  category: 'text',
  base: 'spreadsheet-converter',
  preset: { to: 'json' },
  summary: 'Convert CSV files to a JSON array of objects, one per row, keyed by the header row, in bulk and offline.',
  keywords: ['csv to json', 'convert csv to json', 'csv json converter', 'csv to json array'],
  wave: 1,
  steps: [
    'Drop one or more .csv files, or press Try an example.',
    'JSON is already picked as the output. Choose a sheet if the file has several, then press Convert.',
    'Download each JSON file, or all of them as one zip.',
  ],
  faq: [
    { q: 'What does the JSON look like?', a: 'An array with one object per row. The first row of the CSV gives the keys, and empty cells become empty strings.' },
    { q: 'Are numbers turned into JSON numbers?', a: 'No. Values keep the exact text from the CSV, so they come out as strings, and codes with leading zeros stay intact.' },
    { q: 'Are my files uploaded?', a: 'No. They are converted with the SheetJS library in this tab. Nothing leaves your device.' },
  ],
};
