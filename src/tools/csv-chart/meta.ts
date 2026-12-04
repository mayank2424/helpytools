import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'csv-chart',
  added: '2026-12-04',
  name: 'CSV chart maker',
  category: 'text',
  summary: 'Turn a CSV file into a bar chart, line chart or pie chart. Pick a column for the labels and a column to total, average or count, then download the chart.',
  keywords: ['csv to chart', 'csv chart maker', 'chart from csv', 'graph csv data', 'csv bar chart', 'csv pie chart', 'csv line chart', 'plot csv', 'visualize csv', 'chart maker'],
  accepts: ['text/csv', '.csv', '.tsv', 'text/tab-separated-values', 'text/plain'],
  outputs: ['image/png'],
  wave: 1,
  steps: [
    'Drop a CSV or TSV file, or load the sample.',
    'Pick the label column, what to measure and the chart type.',
    'Download the chart as a PNG or an SVG.',
  ],
  faq: [
    { q: 'How are the numbers worked out?', a: 'Rows are grouped by the label column. For each group the tool totals or averages the number column you pick, or just counts the rows. Cells that are not numbers are skipped for totals and averages.' },
    { q: 'What if there are many different labels?', a: 'The chart shows up to 12 groups. If there are more, the smallest ones are folded into a single "Other" group so the chart stays readable.' },
    { q: 'Which format should I download?', a: 'PNG works everywhere, such as slides, documents and chat. SVG stays sharp at any size and can be edited in a design tool.' },
  ],
};
