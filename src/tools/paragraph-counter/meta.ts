import type { ToolMeta } from '../../kit/types';

/** Preset of word-counter: Word counter leading with paragraphs. */
export const meta: ToolMeta = {
  slug: 'paragraph-counter',
  added: '2026-12-04',
  name: 'Paragraph counter',
  category: 'text',
  base: 'word-counter',
  preset: { lead: 'paragraphs' },
  summary: 'Count paragraphs as you type, where a blank line starts a new one, plus words, sentences and reading time.',
  keywords: ['paragraph counter', 'count paragraphs', 'how many paragraphs', 'paragraph count'],
  wave: 1,
  steps: [
    'Paste or type your text, or open a .txt, .md or Word .docx file.',
    'Read the paragraph count at the top. It updates as you type.',
    'Scroll down for words, sentences, paragraphs, reading time and your most used words.',
  ],
  faq: [
    { q: 'What counts as a paragraph?', a: 'A block of text separated from the next one by at least one blank line. Lines without a blank line between them belong to the same paragraph.' },
    { q: 'My paragraphs show as one. Why?', a: 'Some editors separate paragraphs with a single line break when you copy. Add a blank line between them and the count updates.' },
    { q: 'Is my text uploaded?', a: 'No. Everything is counted in this tab, Word files included. Nothing leaves your device.' },
  ],
};
