import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'csv-merge',
  added: '2026-12-04',
  name: 'Merge CSV files',
  category: 'text',
  summary: 'Combine several CSV files into one. Columns are matched by header name, so files with columns in a different order, or with extra columns, still line up.',
  keywords: ['merge csv', 'combine csv files', 'join csv files', 'append csv', 'concatenate csv', 'stack csv', 'merge csv by header', 'csv combiner'],
  accepts: ['text/csv', '.csv', '.tsv', 'text/tab-separated-values', 'text/plain'],
  outputs: ['text/csv'],
  wave: 1,
  steps: [
    'Drop two or more CSV files. They are merged in the order listed.',
    'Choose whether to add a column saying which file each row came from.',
    'Press Merge and download one CSV.',
  ],
  faq: [
    { q: 'What if the files have different columns?', a: 'Columns are matched by header name, ignoring upper and lower case. A column that only some files have is kept, and left blank for rows from the other files.' },
    { q: 'Does it remove duplicate rows?', a: 'No, every row from every file is kept. To remove repeats afterwards, send the result to CSV studio.' },
    { q: 'Can the files use different separators?', a: 'Yes. Each file is checked on its own for commas, semicolons, tabs or pipes. The merged file uses commas.' },
  ],
};
