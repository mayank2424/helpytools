import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'html-entities',
  added: '2026-12-02',
  name: 'HTML entity encoder and decoder',
  category: 'dev',
  summary: 'Escape text for safe use in HTML, or turn entities like &amp; and &#233; back into readable characters.',
  keywords: ['html entities', 'html escape', 'html unescape', 'html encode', 'html decode', 'escape html', '&amp;', '&nbsp;', 'special characters', 'entity converter'],
  wave: 1,
  steps: [
    'Choose Encode or Decode.',
    'Paste your text or HTML. The result updates as you type.',
    'Copy or download the result.',
  ],
  faq: [
    { q: 'Which characters are encoded?', a: 'Always the five that matter in HTML: & < > " and the apostrophe. Turn on non-ASCII encoding to also write accented letters, symbols and emoji as entities, named where a name exists or as numbers.' },
    { q: 'Which named entities can it decode?', a: 'All 253 names from HTML 4 (such as &eacute;, &mdash; and &euro;) plus every numeric reference. Any other name is left as it is and listed so you can check it.' },
    { q: 'Does it run my HTML?', a: 'No. The text is treated as plain characters and never rendered or executed.' },
  ],
};
