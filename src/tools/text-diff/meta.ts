import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'text-diff',
  added: '2026-12-02',
  name: 'Compare text (diff)',
  category: 'text',
  summary: 'Compare two texts or files side by side or inline, by line, word or character, with changes highlighted and a downloadable patch.',
  keywords: ['diff', 'compare text', 'text compare', 'difference checker', 'diff checker', 'compare files', 'what changed', 'patch', 'track changes'],
  accepts: ['.txt', '.md', '.csv', '.json', '.html', '.css', '.js', '.ts', '.xml', '.yaml', '.yml', 'text/plain', 'text/markdown'],
  outputs: ['text/x-diff'],
  wave: 1,
  steps: [
    'Paste the original text on the left and the changed text on the right, or drop a file onto each box.',
    'Choose to compare by line, word or character, and a side-by-side or inline view.',
    'Read the highlighted changes, or download them as a unified .diff patch.',
  ],
  faq: [
    { q: 'Should I compare by line, word or character?', a: 'Line works best for code, lists and long documents. Word is best for prose, where one edited word should not mark a whole paragraph. Character shows the tiniest edits, such as a changed digit or a missing comma.' },
    { q: 'What is in the downloaded patch?', a: 'A unified diff of the two texts by line, the format git and patch use, with three lines of context around each change.' },
    { q: 'Are my files uploaded to compare them?', a: 'No. Both texts are compared by a script running in your browser, using the open source jsdiff library.' },
  ],
};
