import type { ToolMeta } from '../../kit/types';

/** Preset of sort-lines: Sort lines set to shuffle. */
export const meta: ToolMeta = {
  slug: 'shuffle-lines',
  added: '2026-12-04',
  name: 'Shuffle lines',
  category: 'text',
  base: 'sort-lines',
  preset: { mode: 'shuffle' },
  summary: 'Put lines of text in a random order, for raffles, quiz questions or test data, and shuffle again with one click.',
  keywords: ['shuffle lines', 'randomize lines', 'random order', 'shuffle list', 'randomize list', 'random line order'],
  wave: 1,
  steps: [
    'Paste your list, one item per line, or open a text file.',
    'The lines are shuffled as you type. Press Shuffle again for a new order.',
    'Copy the result or download it as a text file.',
  ],
  faq: [
    { q: 'How random is the order?', a: 'Each shuffle is a Fisher Yates shuffle driven by your browser\'s cryptographic random number generator, so every order is equally likely.' },
    { q: 'What happens to empty lines and spaces?', a: 'By default empty lines are removed and spaces around each line are trimmed. Untick those options to keep them.' },
    { q: 'Is my text uploaded?', a: 'No. The conversion runs in this tab as you type. Nothing you paste leaves your device.' },
  ],
};
