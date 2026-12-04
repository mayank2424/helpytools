import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'find-and-replace',
  added: '2026-12-02',
  name: 'Find and replace',
  category: 'text',
  summary: 'Find and replace text with plain words or regular expressions with capture groups, a live match count and highlighted matches.',
  keywords: ['search and replace', 'regex replace', 'regular expression', 'replace text', 'substitute', 'bulk replace', 'capture groups', 'find text'],
  accepts: ['.txt', '.md', '.csv', 'text/plain', 'text/markdown', 'text/csv'],
  wave: 1,
  steps: [
    'Paste your text or open a file, then type what to find and what to put in its place.',
    'Turn on regular expressions, match case or whole words if you need them. Matches are highlighted and counted as you type.',
    'Copy or download the result.',
  ],
  faq: [
    { q: 'How do I use capture groups?', a: 'Turn on "Regular expression", wrap parts of the pattern in parentheses and use $1, $2 and so on in the replacement. Named groups work too: (?<year>\\d{4}) and $<year>. $& inserts the whole match.' },
    { q: 'Can I insert a line break?', a: 'In regular expression mode, \\n in the replacement becomes a new line and \\t a tab. In plain mode the replacement is used exactly as typed.' },
    { q: 'Which regular expression syntax is this?', a: 'JavaScript\'s, with the Unicode flag on, so \\p{L} matches any letter. ^ and $ match at the start and end of each line.' },
  ],
};
