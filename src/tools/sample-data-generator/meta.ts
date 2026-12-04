import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'sample-data-generator',
  added: '2026-12-04',
  name: 'Sample data generator',
  category: 'dev',
  summary: 'Make a table of realistic looking, made up data: names, emails, cities, dates, amounts and more. Pick the columns and how many rows, then save as CSV or JSON.',
  keywords: ['sample data generator', 'fake data generator', 'mock data', 'dummy data', 'test data generator', 'random csv', 'generate csv', 'fake names and emails', 'mock json', 'placeholder data', 'tabular data generator'],
  outputs: ['text/csv'],
  wave: 1,
  steps: [
    'Tick the columns you want, in the order you want them.',
    'Set how many rows, up to 10,000.',
    'Download the table as CSV or JSON, or copy it.',
  ],
  faq: [
    { q: 'Is any of this real data?', a: 'No. Names are put together at random from short lists, every email ends in example.com (a domain set aside for examples), and numbers and dates are random. Any match with a real person is a coincidence.' },
    { q: 'What is it for?', a: 'Filling a design mockup, testing a spreadsheet import, trying a chart, or demoing an app without using real customer details.' },
    { q: 'Can I get the same table again?', a: 'Yes. The seed number decides the result: the same seed, columns and row count always give the same table. Change the seed, or press New data, for a different one.' },
  ],
};
