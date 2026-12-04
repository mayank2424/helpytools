import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'thread-splitter',
  added: '2026-12-04',
  name: 'Thread splitter',
  category: 'social',
  summary: 'Paste a long post and split it into numbered parts that fit X, Bluesky, Threads or Mastodon, broken at sentences, with a copy button on each part.',
  keywords: ['thread splitter', 'tweet splitter', 'split text into tweets', 'thread maker', 'x thread', 'twitter thread', 'bluesky thread', 'threads post splitter', 'character limit', 'split long post'],
  wave: 1,
  steps: [
    'Paste or type your long post.',
    'Pick where it is going, or set your own character limit.',
    'Copy each numbered part in order and post them as a thread.',
  ],
  faq: [
    { q: 'Where does it break the text?', a: 'At blank lines first, then at the ends of sentences, then between words. A single word longer than the limit is cut as a last resort.' },
    { q: 'Does the counter fit inside the limit?', a: 'Yes. The " 2/7" counter at the end of each part is counted, so every part stays within the limit you picked.' },
    { q: 'Are the character counts exact for every network?', a: 'They count each letter or emoji as one character. Networks have their own rules for links and some symbols (X counts every link as 23 characters, for example), so leave a little room if your post has links.' },
  ],
};
