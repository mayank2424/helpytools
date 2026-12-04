import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'csv-split',
  added: '2026-12-04',
  name: 'Split CSV file',
  category: 'text',
  summary: 'Cut a large CSV into smaller files, by a number of rows or by the values in a column. Every part keeps the header row, and they download together as a zip.',
  keywords: ['split csv', 'csv splitter', 'split csv by rows', 'split large csv', 'split csv by column', 'divide csv', 'chunk csv', 'break csv into files'],
  accepts: ['text/csv', '.csv', '.tsv', 'text/tab-separated-values', 'text/plain'],
  outputs: ['text/csv'],
  wave: 1,
  steps: [
    'Drop a CSV or TSV file.',
    'Choose rows per file, or pick a column to make one file for each value in it.',
    'Press Split and download the parts.',
  ],
  faq: [
    { q: 'Does each part keep the header?', a: 'Yes. Every file starts with the same header row as the original, so each one opens properly by itself.' },
    { q: 'What does splitting by column do?', a: 'It makes one file for every different value in the column you pick. Splitting orders by city gives one file per city, for example.' },
    { q: 'Why would I split a CSV?', a: 'Some import forms and spreadsheet apps limit how many rows they accept. Smaller files are also easier to email or to hand to different people.' },
  ],
};
