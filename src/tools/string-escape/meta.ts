import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'string-escape',
  added: '2026-12-02',
  name: 'String escape and unescape',
  category: 'dev',
  summary: 'Escape or unescape a string for JSON, JavaScript, HTML, URLs, CSV or regular expressions, with clear errors for broken escapes.',
  keywords: ['escape string', 'unescape', 'json escape', 'javascript escape', 'escape quotes', 'regex escape', 'csv escape', 'backslash', 'escape newline', 'stringify'],
  wave: 1,
  steps: [
    'Pick the language: JSON, JavaScript, HTML, URL, CSV or Regex.',
    'Choose Escape or Unescape and paste your text.',
    'Copy the result straight into your code.',
  ],
  faq: [
    { q: 'What does JSON escaping produce?', a: 'The inside of a JSON string, without the surrounding quotes: quotes, backslashes and control characters such as line breaks become \\", \\\\ and \\n.' },
    { q: 'Which regex characters are escaped?', a: 'The characters with special meaning in a JavaScript regular expression: \\ ^ $ . * + ? ( ) [ ] { } | and the slash, so the text matches literally inside /.../ or new RegExp().' },
    { q: 'When does CSV add quotes?', a: 'When the value contains a comma, a double quote, a line break or leading or trailing spaces. Quotes inside are doubled, as RFC 4180 describes.' },
  ],
};
