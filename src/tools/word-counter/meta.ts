import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'word-counter',
  added: '2026-12-02',
  name: 'Word counter',
  category: 'text',
  summary: 'Count words, characters, sentences and paragraphs as you type, with reading and speaking time and your most used words.',
  keywords: ['word count', 'character count', 'letter count', 'count words', 'reading time', 'speaking time', 'keyword density', 'essay length', 'docx word count'],
  accepts: ['.txt', '.md', '.markdown', 'text/plain', 'text/markdown', '.docx'],
  wave: 1,
  steps: [
    'Paste or type your text, or open a .txt, .md or Word .docx file.',
    'Read the counts as you type: words, characters with and without spaces, sentences and paragraphs.',
    'Adjust the reading and speaking speeds if you like, and check your most used words.',
  ],
  faq: [
    { q: 'How are words counted?', a: 'A word is a run of letters or digits; apostrophes and hyphens inside a word keep it together, so "don\'t" and "well-known" are one word each. Chinese and Japanese characters count one word each, as word processors do.' },
    { q: 'Where do the reading and speaking times come from?', a: 'Reading time uses 238 words per minute, the average silent reading rate for English non-fiction found by Brysbaert (2019) in a review of 190 studies. Speaking time uses 130 words per minute, a steady presentation pace. You can change both rates to match your own.' },
    { q: 'Does it count text in Word files?', a: 'Yes. Open a .docx file and its text is extracted on your device, then counted. Older .doc files need to be saved as .docx first.' },
    { q: 'Which words are left out of the keyword list?', a: 'Common English words such as "the", "and" and "of", plus numbers and single letters, so the list shows the words your text is actually about. Untick the option to include them.' },
  ],
};
