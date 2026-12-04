import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'sort-lines',
  added: '2026-12-02',
  name: 'Sort lines',
  category: 'text',
  summary: 'Sort lines of text alphabetically, in natural number order or by length, reverse or shuffle them, with case and trimming options.',
  keywords: ['sort list', 'alphabetize', 'alphabetical order', 'a to z', 'natural sort', 'shuffle lines', 'randomize list', 'reverse lines', 'order lines'],
  accepts: ['.txt', '.md', '.csv', 'text/plain', 'text/markdown', 'text/csv'],
  wave: 1,
  steps: [
    'Paste your lines or open a text file.',
    'Pick an order: A to Z, natural (so 2 comes before 10), by length, reversed or shuffled.',
    'Copy or download the sorted lines.',
  ],
  faq: [
    { q: 'What is natural sort?', a: 'It reads numbers inside lines as numbers, so "file 2" comes before "file 10". Plain alphabetical order would put "file 10" first because 1 comes before 2.' },
    { q: 'How random is the shuffle?', a: 'It uses the Fisher and Yates shuffle with random numbers from your browser\'s crypto API, so every order is equally likely. Press Shuffle again for a new order.' },
    { q: 'Does it sort accented letters correctly?', a: 'Yes. Sorting uses your browser\'s language-aware collation, so "é" sorts next to "e" rather than after "z".' },
  ],
};
