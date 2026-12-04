import type { ToolMeta } from '../../kit/types';

/** Preset of word-counter: Word counter leading with reading time. */
export const meta: ToolMeta = {
  slug: 'reading-time',
  added: '2026-12-04',
  name: 'Reading time calculator',
  category: 'text',
  base: 'word-counter',
  preset: { lead: 'reading' },
  summary: 'See how long your text takes to read as you type, with a speed you can change, plus speaking time and word count.',
  keywords: ['reading time', 'reading time calculator', 'how long to read', 'minutes to read', 'read time estimator', 'speech time'],
  wave: 1,
  steps: [
    'Paste or type your text, or open a .txt, .md or Word .docx file.',
    'Read the reading time at the top. It updates as you type.',
    'Change the reading or speaking speed below if your readers are faster or slower.',
  ],
  faq: [
    { q: 'What reading speed does it use?', a: '238 words per minute by default, the average silent reading rate for English non-fiction found by Brysbaert (2019). You can type your own speed and the time updates.' },
    { q: 'How is speaking time worked out?', a: 'From the same word count at 130 words per minute, a steady presentation pace. Change it to match your own pace.' },
    { q: 'Is my text uploaded?', a: 'No. Everything is counted in this tab, Word files included. Nothing leaves your device.' },
  ],
};
