import type { ToolMeta } from '../../kit/types';

/** Preset of case-converter: Case converter set to UPPER CASE. */
export const meta: ToolMeta = {
  slug: 'uppercase',
  added: '2026-12-04',
  name: 'Convert to UPPERCASE',
  category: 'text',
  base: 'case-converter',
  preset: { case: 'upper' },
  summary: 'Change any text to UPPER CASE in one go, keeping line breaks, spacing, digits and punctuation exactly as they were.',
  keywords: ['uppercase', 'upper case converter', 'convert to uppercase', 'all caps', 'caps lock text'],
  wave: 1,
  steps: [
    'Paste or type your text, or open a .txt or .md file.',
    'UPPER CASE is already picked, so the converted text appears as you type.',
    'Copy the result or download it as a text file.',
  ],
  faq: [
    { q: 'Does it change anything besides letters?', a: 'No. Only lower case letters change. Spaces, line breaks, digits and punctuation stay exactly as you typed them.' },
    { q: 'What happens to the German ß?', a: 'Your browser\'s upper casing rules apply, and they turn ß into SS, so the text can get slightly longer.' },
    { q: 'Is my text uploaded?', a: 'No. The conversion runs in this tab as you type. Nothing you paste leaves your device.' },
  ],
};
