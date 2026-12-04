import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'json-diff',
  added: '2026-12-04',
  name: 'JSON diff',
  category: 'dev',
  summary: 'Compare two JSON documents and see exactly which values were added, removed or changed, listed by path. Key order is ignored.',
  keywords: ['json diff', 'compare json', 'compare two json files', 'json compare', 'json difference', 'diff two json', 'api response diff', 'config diff', 'json changes'],
  wave: 1,
  steps: [
    'Paste the original JSON on the left and the new JSON on the right.',
    'Read the list of changes, each with its path and the before and after values.',
    'Copy the list to share it in a review or a bug report.',
  ],
  faq: [
    { q: 'Does key order matter?', a: 'No. Two objects with the same keys and values in a different order count as equal. Arrays are compared position by position, so order does matter inside arrays.' },
    { q: 'How is this different from a text diff?', a: 'A text diff compares lines, so reformatting or reordering keys shows up as changes. This compares the data itself, so only real differences are listed.' },
    { q: 'Is my JSON sent anywhere?', a: 'No. The comparison runs in this browser tab, so API responses and config files stay on your device.' },
  ],
};
