import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'markdown-table-generator',
  added: '2026-12-02',
  name: 'Markdown table generator',
  category: 'text',
  summary: 'Build a GitHub Markdown table in a grid, or paste cells from Excel, Google Sheets or a CSV, set column alignment and copy neat Markdown.',
  keywords: ['markdown table', 'md table', 'table generator', 'csv to markdown', 'excel to markdown', 'github table', 'tsv to markdown', 'table formatter'],
  accepts: ['.csv', '.tsv', '.md', '.txt', 'text/csv', 'text/tab-separated-values'],
  outputs: ['text/markdown'],
  wave: 1,
  steps: [
    'Type into the grid, or paste cells copied from a spreadsheet, a CSV or an existing Markdown table.',
    'Add or remove rows and columns and choose each column\'s alignment.',
    'Copy the Markdown table, with pipes lined up so it reads well as plain text too.',
  ],
  faq: [
    { q: 'Can I paste straight from Excel or Google Sheets?', a: 'Yes. Copied cells arrive as tab-separated text, which is detected automatically. Comma and semicolon separated CSV works too, and so does an existing Markdown table you want to reformat.' },
    { q: 'How do I put a pipe character in a cell?', a: 'Just type it. Pipes inside cells are escaped as \\| in the Markdown so they do not split the cell.' },
    { q: 'Where does this table format work?', a: 'GitHub, GitLab, most Markdown editors and static site generators that support GitHub flavoured Markdown tables. The first row is always the header.' },
  ],
};
