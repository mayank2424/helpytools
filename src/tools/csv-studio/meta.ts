import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'csv-studio',
  added: '2026-12-04',
  name: 'CSV studio',
  category: 'text',
  summary: 'Explore a CSV file: search and filter rows, see what is in every column, chart it, remove duplicates and blanks, then export as CSV, JSON or Markdown.',
  keywords: ['csv studio', 'csv viewer', 'csv filter', 'filter csv rows', 'csv analyzer', 'csv column stats', 'remove duplicates csv', 'clean csv', 'csv to json', 'csv explorer', 'query csv', 'csv cleaner'],
  accepts: ['text/csv', '.csv', '.tsv', 'text/tab-separated-values', 'text/plain'],
  outputs: ['text/csv'],
  wave: 1,
  steps: [
    'Drop a CSV or TSV file, or load the sample.',
    'Search, add filters, hide columns and clean up. The column cards and the chart show what is in the data.',
    'Export what is left as CSV, JSON or a Markdown table, or download the chart.',
  ],
  faq: [
    { q: 'How big a file can it open?', a: 'It is built for everyday files of up to tens of thousands of rows. The table shows the first 200 matching rows to stay fast, while the counts, column cards and exports always use every matching row.' },
    { q: 'What do the column cards show?', a: 'For each column: how many cells are filled or empty, how many different values there are, and the most common values. Columns that hold only numbers also show the smallest, largest, total and average.' },
    { q: 'How is this different from the CSV editor?', a: 'The CSV editor is for changing cells by hand. CSV studio is for understanding and shaping a file: filtering, checking columns, cleaning and exporting.' },
    { q: 'Is my data sent anywhere?', a: 'No. The file is read by this browser tab and never leaves your device.' },
  ],
};
