import type { ToolMeta } from '../../kit/types';

/** Preset of word-counter: Word counter leading with characters. */
export const meta: ToolMeta = {
  slug: 'character-counter',
  added: '2026-12-04',
  name: 'Character counter',
  category: 'text',
  base: 'word-counter',
  preset: { lead: 'chars' },
  summary: 'Count characters as you type, spaces included, with the count without spaces, words and sentences next to it.',
  keywords: ['character counter', 'character count', 'count characters', 'characters with spaces', 'char counter', 'letter count online'],
  wave: 1,
  steps: [
    'Paste or type your text, or open a .txt, .md or Word .docx file.',
    'Read the character count at the top. It updates as you type.',
    'Scroll down for words, sentences, paragraphs, reading time and your most used words.',
  ],
  faq: [
    { q: 'Are spaces and line breaks counted?', a: 'Yes. The big number counts every character, spaces and line breaks included. The Without spaces box next to it leaves out spaces, tabs and line breaks.' },
    { q: 'How are emoji and accented letters counted?', a: 'As people see them: an emoji, a flag or an accented letter counts as one character, even when it is stored as several code points. Some sites count code units instead, so their number can be higher.' },
    { q: 'Is my text uploaded?', a: 'No. Everything is counted in this tab, Word files included. Nothing leaves your device.' },
  ],
};
