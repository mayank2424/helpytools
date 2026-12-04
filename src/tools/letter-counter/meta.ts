import type { ToolMeta } from '../../kit/types';

/** Preset of word-counter: Word counter leading with letters. */
export const meta: ToolMeta = {
  slug: 'letter-counter',
  added: '2026-12-04',
  name: 'Letter counter',
  category: 'text',
  base: 'word-counter',
  preset: { lead: 'letters' },
  summary: 'Count only the letters in your text, leaving out spaces, digits and punctuation, with characters and words alongside.',
  keywords: ['letter counter', 'count letters', 'how many letters', 'letter count', 'letters in a word'],
  wave: 1,
  steps: [
    'Paste or type your text, or open a .txt, .md or Word .docx file.',
    'Read the letter count at the top. It updates as you type.',
    'Scroll down for words, sentences, paragraphs, reading time and your most used words.',
  ],
  faq: [
    { q: 'What counts as a letter?', a: 'Any letter in any alphabet, such as a, é, ß, Ж or 字. Spaces, digits, punctuation and emoji are left out. To count everything, look at the Characters box.' },
    { q: 'How are accented letters counted?', a: 'Once each. An é counts as one letter whether it is stored as a single character or as an e plus an accent mark.' },
    { q: 'Is my text uploaded?', a: 'No. Everything is counted in this tab, Word files included. Nothing leaves your device.' },
  ],
};
