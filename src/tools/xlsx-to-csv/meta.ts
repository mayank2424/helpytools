import type { ToolMeta } from '../../kit/types';

/** Preset of spreadsheet-converter: Spreadsheet converter set to CSV out. */
export const meta: ToolMeta = {
  slug: 'xlsx-to-csv',
  added: '2026-12-04',
  name: 'Excel to CSV',
  category: 'text',
  base: 'spreadsheet-converter',
  preset: { to: 'csv' },
  summary: 'Convert Excel .xlsx and .xls sheets to CSV files, one sheet or all of them, in bulk and right in your browser.',
  keywords: ['xlsx to csv', 'excel to csv', 'xls to csv', 'convert excel to csv', 'save excel as csv'],
  wave: 1,
  steps: [
    'Drop one or more .xlsx or .xls files, or press Try an example.',
    'CSV is already picked as the output. Choose a sheet if the file has several, then press Convert.',
    'Download each CSV file, or all of them as one zip.',
  ],
  faq: [
    { q: 'What happens to a workbook with several sheets?', a: 'CSV holds one table, so pick a sheet, or All sheets to get one CSV file per sheet.' },
    { q: 'Are formulas and formatting kept?', a: 'No. CSV holds only values, so you get the result of each formula, and styling, charts and comments are left out.' },
    { q: 'Are my files uploaded?', a: 'No. They are converted with the SheetJS library in this tab. Nothing leaves your device.' },
  ],
};
