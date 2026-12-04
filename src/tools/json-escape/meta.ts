import type { ToolMeta } from '../../kit/types';

/** Preset of string-escape: String escape set to JSON, escape. */
export const meta: ToolMeta = {
  slug: 'json-escape',
  added: '2026-12-04',
  name: 'JSON escape',
  category: 'dev',
  base: 'string-escape',
  preset: { lang: 'json', dir: 'escape' },
  summary: 'Escape text for use inside a JSON string: quotes, backslashes, tabs and line breaks become \\", \\\\, \\t and \\n.',
  keywords: ['json escape', 'escape json string', 'json string escape', 'escape quotes json', 'json stringify text'],
  wave: 1,
  steps: [
    'Paste the text you want to put inside a JSON string.',
    'JSON and Escape are already picked, so the escaped text appears as you type.',
    'Copy it and paste it between double quotes in your JSON.',
  ],
  faq: [
    { q: 'Are the surrounding quotes added?', a: 'No. You get the inside of the string, so you can paste it between the quotes you already have.' },
    { q: 'What about accents and emoji?', a: 'They are left as they are, which JSON allows. Tick Escape non-ASCII to write them as \\u escapes instead, for systems that only accept ASCII.' },
    { q: 'How do I go the other way?', a: 'Open JSON unescape, or switch Direction to Unescape on this page.' },
  ],
};
