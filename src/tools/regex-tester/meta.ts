import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'regex-tester',
  added: '2026-12-02',
  name: 'Regex tester',
  category: 'dev',
  summary: 'Test a JavaScript regular expression live: matches highlighted, capture groups in a table, flags, replace, and a plain-English explanation.',
  keywords: ['regex', 'regexp', 'regular expression', 'regex tester', 'regex101', 'regex checker', 'test regex online', 'capture groups', 'regex replace', 'pattern matching', 'explain regex'],
  wave: 1,
  steps: [
    'Type a pattern and pick flags such as g, i or m, or press Try an example.',
    'Paste the text to search. Matches are highlighted and every capture group is listed.',
    'Read the explanation of each token, and try a replacement with $1 or $<name>.',
  ],
  faq: [
    { q: 'Which regex flavour is this?', a: 'JavaScript, using your browser\'s own RegExp engine, so results match what your code will do in this browser. Other languages such as PCRE, Python or Go differ in places, for example in lookbehind support and possessive quantifiers.' },
    { q: 'What happens with a pattern that never finishes?', a: 'Matching runs in a background worker. If it takes longer than one second it is stopped and the page tells you, so a pattern with catastrophic backtracking like (a+)+$ cannot freeze the tab.' },
    { q: 'Why are the d and v flags missing?', a: 'They only appear when your browser supports them. d records group positions and v is the newer Unicode sets mode; older browsers do not have them.' },
  ],
};
