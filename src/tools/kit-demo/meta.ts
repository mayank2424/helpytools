import type { ToolMeta } from '../../kit/types';

/** Internal tool used by the kit's end-to-end tests. Hidden from listings and search. */
export const meta: ToolMeta = {
  slug: 'kit-demo',
  added: '2026-12-02',
  name: 'Kit demo',
  category: 'dev',
  summary: 'Uppercases text files. Used to test the shared tool kit.',
  keywords: ['test'],
  accepts: ['text/plain', '.txt'],
  outputs: ['text/plain'],
  wave: 1,
  steps: ['Drop a text file.', 'Press Uppercase.', 'Download the result.'],
  faq: [{ q: 'Is this a real tool?', a: 'No. It exists so the test suite can exercise the shared kit.' }],
  hidden: true,
};
