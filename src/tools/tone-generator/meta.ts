import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'tone-generator',
  added: '2026-12-02',
  name: 'Tone generator',
  category: 'audio',
  summary: 'Play a sine, square, sawtooth or triangle tone from 20 Hz to 20 kHz, sweep between frequencies, or save the tone as a WAV file.',
  keywords: ['frequency generator', 'sine wave', 'test tone', 'hz', 'sweep', 'hearing test', 'square wave', 'signal generator', '440 hz', 'tinnitus frequency'],
  outputs: ['audio/wav'],
  wave: 1,
  related: 'soundlane',
  steps: ['Turn your device volume down, then press Play.', 'Set the frequency with the slider or type it, and pick a waveform.', 'Sweep between two frequencies, or save a few seconds as a WAV file.'],
  faq: [
    { q: 'Is it safe for my ears and speakers?', a: 'Start quiet. The tone begins at -20 dBFS and your device volume still matters, so turn it down first. Very high and very low tones can be loud even when they are hard to hear, and long, loud tones can damage hearing and small speakers.' },
    { q: 'Why can\'t I hear the highest frequencies?', a: 'Hearing range shrinks with age, and many phone and laptop speakers cannot play much below 100 Hz or above about 16 kHz. If a tone is silent, try headphones at a low volume.' },
    { q: 'Are the square and sawtooth waves clean?', a: 'Playback uses the browser\'s own band-limited oscillators. The WAV export uses PolyBLEP band limiting, which removes most aliasing.' },
  ],
};
