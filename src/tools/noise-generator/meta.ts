import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'noise-generator',
  added: '2026-12-02',
  name: 'White, pink and brown noise',
  category: 'audio',
  summary: 'Play endless white, pink or brown noise for focus, sleep or masking sound, with a volume control and a sleep timer.',
  keywords: ['white noise', 'pink noise', 'brown noise', 'brownian noise', 'red noise', 'sleep sound', 'focus noise', 'noise machine', 'tinnitus', 'background noise'],
  outputs: ['audio/wav'],
  wave: 1,
  steps: ['Pick white, pink or brown noise.', 'Press Play and set the volume.', 'Set a timer if you want it to fade out and stop on its own.'],
  faq: [
    { q: 'What is the difference between the colours?', a: 'White noise has equal power at every frequency and sounds hissy. Pink noise loses 3 dB per octave, so it sounds more even and softer. Brown noise loses 6 dB per octave and sounds like a deep rumble or a waterfall.' },
    { q: 'Does it loop?', a: 'No. The noise is generated live, sample by sample, in an audio worklet, so it never repeats and has no loop seam.' },
    { q: 'Will it keep playing with the screen off?', a: 'That depends on the browser and phone. Most desktop browsers keep playing in a background tab; mobile browsers may pause audio when the screen locks.' },
  ],
};
