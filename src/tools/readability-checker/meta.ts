import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'readability-checker',
  added: '2026-12-02',
  name: 'Readability checker',
  category: 'text',
  summary: 'Score English text with Flesch reading ease and the Flesch-Kincaid grade level, and see long sentences and likely passive voice highlighted.',
  keywords: ['flesch reading ease', 'flesch kincaid', 'grade level', 'readability score', 'plain english', 'passive voice checker', 'long sentences', 'hemingway'],
  accepts: ['.txt', '.md', '.docx', 'text/plain', 'text/markdown'],
  wave: 1,
  steps: [
    'Paste your English text, or open a .txt, .md or .docx file.',
    'Read the Flesch reading ease score and the US school grade level, worked out as you type.',
    'Shorten the highlighted long sentences and check the passive voice hints.',
  ],
  faq: [
    { q: 'How are the scores calculated?', a: 'Flesch reading ease = 206.835 - 1.015 x (words per sentence) - 84.6 x (syllables per word), from Rudolf Flesch, "A new readability yardstick", Journal of Applied Psychology, 1948. Flesch-Kincaid grade = 0.39 x (words per sentence) + 11.8 x (syllables per word) - 15.59, from Kincaid and colleagues\' 1975 report for the US Navy.' },
    { q: 'What is a good score?', a: 'Higher reading ease means easier text. 60 to 70 is plain English that most adults read comfortably; 30 and below is very hard. The grade level is the US school year that should understand the text: aim for 8 or lower for a general audience.' },
    { q: 'How accurate are the passive voice hints?', a: 'They are a heuristic: a form of "to be" followed by a word ending in -ed or a common irregular past participle. That catches most passive sentences but can also mark phrases such as "is closed" used as an adjective, so treat each hint as a prompt to look, not a rule.' },
    { q: 'Does it work for languages other than English?', a: 'No. Both formulas and the syllable counting are built for English, so scores for other languages are not meaningful.' },
  ],
};
