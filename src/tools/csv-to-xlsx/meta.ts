import type { ToolMeta } from '../../kit/types';

/** Preset of spreadsheet-converter: Spreadsheet converter set to Excel out. */
export const meta: ToolMeta = {
  slug: 'csv-to-xlsx',
  added: '2026-12-04',
  name: 'CSV to Excel',
  category: 'text',
  base: 'spreadsheet-converter',
  preset: { to: 'xlsx' },
  summary: 'Turn CSV files into Excel .xlsx workbooks in bulk, with the separator detected for you and nothing uploaded.',
  keywords: ['csv to xlsx', 'csv to excel', 'convert csv to excel', 'csv to xls', 'open csv in excel'],
  wave: 1,
  steps: [
    'Drop one or more .csv files, or press Try an example.',
    'Excel (.xlsx) is already picked as the output. Choose a sheet if the file has several, then press Convert.',
    'Download each Excel (.xlsx) file, or all of them as one zip.',
  ],
  faq: [
    { q: 'Does it handle semicolon separated files?', a: 'Yes. The separator is detected from the first lines, so CSV files that use semicolons or tabs are read correctly.' },
    { q: 'Will numbers be numbers in Excel?', a: 'No. Cells keep the exact text from the CSV, so leading zeros in codes such as 007 survive. Excel can turn them into numbers if you need to calculate with them.' },
    { q: 'Are my files uploaded?', a: 'No. They are converted with the SheetJS library in this tab. Nothing leaves your device.' },
  ],
};
