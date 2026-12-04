import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'csv-editor',
  added: '2026-12-02',
  name: 'CSV editor',
  category: 'text',
  summary: 'Open a CSV or TSV file in a fast, sortable, editable table that handles 50,000 rows, add or delete rows and columns, and save it back as CSV.',
  keywords: ['csv viewer', 'edit csv', 'csv online', 'tsv editor', 'open csv', 'csv table', 'semicolon csv', 'csv cleaner', 'spreadsheet'],
  accepts: ['.csv', '.tsv', '.txt', 'text/csv', 'text/tab-separated-values'],
  outputs: ['text/csv'],
  wave: 1,
  steps: [
    'Open or drop a .csv or .tsv file. The separator (comma, semicolon, tab or pipe) is detected for you.',
    'Click a cell to edit it, sort by any column, filter rows, and add or delete rows and columns.',
    'Save the table as CSV with the separator you need.',
  ],
  faq: [
    { q: 'How big a file can it open?', a: 'Tens of thousands of rows stay smooth, because only the rows on screen are drawn. The whole file is held in your browser\'s memory, so very large files depend on your device.' },
    { q: 'Does sorting change my file?', a: 'Sorting changes the order rows are shown and saved in. Press the column\'s sort button again to switch direction, and a third time to go back to the original order.' },
    { q: 'Are quotes and line breaks inside cells kept?', a: 'Yes. Fields in double quotes can hold separators, quotes and line breaks, as in RFC 4180, and they are quoted again when you save.' },
  ],
};
