import type { ToolMeta } from '../../kit/types';

/** Preset of spreadsheet-converter: Spreadsheet converter set to CSV out. */
export const meta: ToolMeta = {
  slug: 'tsv-to-csv',
  added: '2026-12-04',
  name: 'TSV to CSV',
  category: 'text',
  base: 'spreadsheet-converter',
  preset: { to: 'csv' },
  summary: 'Convert tab separated .tsv files to comma separated CSV, with quotes added where a value needs them.',
  keywords: ['tsv to csv', 'tab separated to csv', 'convert tsv to csv', 'tab delimited to comma'],
  wave: 1,
  steps: [
    'Drop one or more .tsv files, or press Try an example.',
    'CSV is already picked as the output. Choose a sheet if the file has several, then press Convert.',
    'Download each CSV file, or all of them as one zip.',
  ],
  faq: [
    { q: 'What happens to commas inside values?', a: 'Values that contain a comma, a quote or a line break are wrapped in double quotes, so they stay in one cell.' },
    { q: 'Can I go back from CSV to TSV?', a: 'Yes. Pick TSV as the output on the same tool and drop a CSV file.' },
    { q: 'Are my files uploaded?', a: 'No. They are converted with the SheetJS library in this tab. Nothing leaves your device.' },
  ],
};
