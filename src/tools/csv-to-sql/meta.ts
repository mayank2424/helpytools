import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'csv-to-sql',
  added: '2026-12-04',
  name: 'CSV to SQL',
  category: 'text',
  summary: 'Turn a CSV file into SQL: a CREATE TABLE statement with column types worked out from the data, and INSERT statements for every row.',
  keywords: ['csv to sql', 'csv to insert statements', 'csv to sql insert', 'csv to create table', 'import csv into database', 'csv to mysql', 'csv to postgres', 'csv to sqlite', 'generate sql from csv'],
  accepts: ['text/csv', '.csv', '.tsv', 'text/tab-separated-values', 'text/plain'],
  wave: 1,
  steps: [
    'Drop a CSV file or paste CSV text.',
    'Set the table name and choose whether to include CREATE TABLE.',
    'Copy the SQL or download it as a .sql file.',
  ],
  faq: [
    { q: 'How are column types chosen?', a: 'A column where every filled cell is a whole number becomes INTEGER, one with decimals becomes REAL, and everything else is TEXT. Values with a leading zero, such as postcodes and phone numbers, stay TEXT so the zero is kept.' },
    { q: 'Which databases does the SQL work with?', a: 'It uses plain SQL that SQLite, PostgreSQL and MySQL accept for simple tables: lower case names, single quoted text and NULL for blank cells. Adjust the types if your database needs something more specific, such as dates.' },
    { q: 'How are quotes and blank cells handled?', a: 'A single quote inside text is doubled, which is the standard way to escape it. Blank cells become NULL.' },
  ],
};
