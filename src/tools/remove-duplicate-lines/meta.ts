import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'remove-duplicate-lines',
  added: '2026-12-02',
  name: 'Remove duplicate lines',
  category: 'text',
  summary: 'Delete repeated lines from a list and keep the first of each, with options to ignore case and spacing, and a count of what was removed.',
  keywords: ['dedupe', 'deduplicate', 'unique lines', 'remove duplicates', 'distinct', 'duplicate remover', 'list cleaner', 'uniq'],
  accepts: ['.txt', '.md', '.csv', 'text/plain', 'text/markdown', 'text/csv'],
  wave: 1,
  steps: [
    'Paste your list, one item per line, or open a text file.',
    'Choose how lines are compared: ignore case, ignore spaces at the edges, or treat runs of spaces as one.',
    'Copy or download the cleaned list. The count shows how many lines were removed.',
  ],
  faq: [
    { q: 'Which copy of a repeated line is kept?', a: 'The first one, in its original position and spelling. Switch to "Keep last" to keep the final copy instead; the order of the remaining lines never changes.' },
    { q: 'Can I see which lines were repeated?', a: 'Yes. Below the result there is a list of every line that appeared more than once and how many times it appeared.' },
    { q: 'Is there a size limit?', a: 'Lists of hundreds of thousands of lines work fine, since everything runs on your device. Very large files are limited only by your browser\'s memory.' },
  ],
};
