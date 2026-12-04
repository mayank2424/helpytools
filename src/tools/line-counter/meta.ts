import type { ToolMeta } from '../../kit/types';

/** Preset of word-counter: Word counter leading with lines. */
export const meta: ToolMeta = {
  slug: 'line-counter',
  added: '2026-12-04',
  name: 'Line counter',
  category: 'text',
  base: 'word-counter',
  preset: { lead: 'lines' },
  summary: 'Count lines in pasted text or a file as you type, empty lines included, with words and characters alongside.',
  keywords: ['line counter', 'count lines', 'how many lines', 'line count', 'number of lines in text'],
  wave: 1,
  steps: [
    'Paste or type your text, or open a .txt, .md or Word .docx file.',
    'Read the line count at the top. It updates as you type.',
    'Scroll down for words, sentences, paragraphs, reading time and your most used words.',
  ],
  faq: [
    { q: 'Are empty lines counted?', a: 'Yes. Every line break starts a new line, so blank lines count, and so does an empty last line after a final line break.' },
    { q: 'Which line endings work?', a: 'Windows (CRLF), Unix (LF) and old Mac (CR) line endings each count as one break.' },
    { q: 'Is my text uploaded?', a: 'No. Everything is counted in this tab, Word files included. Nothing leaves your device.' },
  ],
};
