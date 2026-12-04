import type { ToolMeta } from '../../kit/types';

/** Preset of case-converter: Case converter set to Sentence case. */
export const meta: ToolMeta = {
  slug: 'sentence-case',
  added: '2026-12-04',
  name: 'Sentence case converter',
  category: 'text',
  base: 'case-converter',
  preset: { case: 'sentence' },
  summary: 'Turn shouty or Title Cased text into sentence case: lower case with a capital at the start of each sentence.',
  keywords: ['sentence case', 'sentence case converter', 'fix all caps', 'capitalize first letter', 'normal case'],
  wave: 1,
  steps: [
    'Paste or type your text, or open a .txt or .md file.',
    'Sentence case is already picked, so the converted text appears as you type.',
    'Copy the result or download it as a text file.',
  ],
  faq: [
    { q: 'What exactly changes?', a: 'Everything is lowered, then the first letter of each sentence and each line is capitalised, and a lone "i" becomes "I".' },
    { q: 'Are names kept?', a: 'Only names with a capital inside, such as iPhone or NASA. A name like London becomes london unless it starts a sentence, so read through names after converting.' },
    { q: 'Is my text uploaded?', a: 'No. The conversion runs in this tab as you type. Nothing you paste leaves your device.' },
  ],
};
