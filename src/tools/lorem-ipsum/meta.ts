import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'lorem-ipsum',
  added: '2026-12-02',
  name: 'Lorem ipsum generator',
  category: 'text',
  summary: 'Generate lorem ipsum placeholder text by paragraphs, sentences, words or list items, as plain text or ready-made HTML.',
  keywords: ['placeholder text', 'dummy text', 'filler text', 'lipsum', 'lorem', 'sample text', 'mock content'],
  wave: 1,
  steps: [
    'Choose paragraphs, sentences, words or list items, and how many.',
    'Decide whether to start with "Lorem ipsum dolor sit amet" and whether to wrap it in HTML tags.',
    'Copy the text or download it. Press Generate again for a fresh variation.',
  ],
  faq: [
    { q: 'Where does lorem ipsum come from?', a: 'It is scrambled Latin based on Cicero\'s "De finibus bonorum et malorum" from 45 BC, used by typesetters as filler text for centuries because it looks like ordinary text without distracting meaning.' },
    { q: 'What does the HTML option produce?', a: 'Paragraphs wrapped in <p> tags, or list items in a <ul> list, ready to paste into a template.' },
  ],
};
