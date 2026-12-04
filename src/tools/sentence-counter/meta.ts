import type { ToolMeta } from '../../kit/types';

/** Preset of word-counter: Word counter leading with sentences. */
export const meta: ToolMeta = {
  slug: 'sentence-counter',
  added: '2026-12-04',
  name: 'Sentence counter',
  category: 'text',
  base: 'word-counter',
  preset: { lead: 'sentences' },
  summary: 'Count sentences as you type, with abbreviations like Dr. and e.g. handled, plus words, paragraphs and reading time.',
  keywords: ['sentence counter', 'count sentences', 'how many sentences', 'sentence count', 'sentences in a paragraph'],
  wave: 1,
  steps: [
    'Paste or type your text, or open a .txt, .md or Word .docx file.',
    'Read the sentence count at the top. It updates as you type.',
    'Scroll down for words, sentences, paragraphs, reading time and your most used words.',
  ],
  faq: [
    { q: 'What counts as a sentence?', a: 'Text that ends with a full stop, question mark, exclamation mark or ellipsis, or a block followed by a blank line. Common abbreviations such as Dr., Mr., e.g. and etc. do not end a sentence, and neither does a single initial like the J. in J. Smith.' },
    { q: 'Does a heading count as a sentence?', a: 'A heading on its own followed by a blank line counts as one, since it is a separate block of words.' },
    { q: 'Is my text uploaded?', a: 'No. Everything is counted in this tab, Word files included. Nothing leaves your device.' },
  ],
};
