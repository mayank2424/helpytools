import type { ToolMeta } from '../../kit/types';

/** Preset of case-converter: Case converter set to lower case. */
export const meta: ToolMeta = {
  slug: 'lowercase',
  added: '2026-12-04',
  name: 'Convert to lowercase',
  category: 'text',
  base: 'case-converter',
  preset: { case: 'lower' },
  summary: 'Change any text to lower case in one go, keeping line breaks, spacing, digits and punctuation exactly as they were.',
  keywords: ['lowercase', 'lower case converter', 'convert to lowercase', 'caps to lowercase', 'uncapitalize text'],
  wave: 1,
  steps: [
    'Paste or type your text, or open a .txt or .md file.',
    'lower case is already picked, so the converted text appears as you type.',
    'Copy the result or download it as a text file.',
  ],
  faq: [
    { q: 'Does it change anything besides capital letters?', a: 'No. Only capital letters change. Spaces, line breaks, digits and punctuation stay exactly as you typed them.' },
    { q: 'Does it work with other alphabets?', a: 'Yes, for every script that has capitals, such as accented Latin, Greek and Cyrillic. It uses your browser\'s own lower casing rules.' },
    { q: 'Is my text uploaded?', a: 'No. The conversion runs in this tab as you type. Nothing you paste leaves your device.' },
  ],
};
