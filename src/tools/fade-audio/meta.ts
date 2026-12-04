import type { ToolMeta } from '../../kit/types';
import { AUDIO_ACCEPT, AUDIO_OUTPUTS } from '../convert-audio/logic';

export const meta: ToolMeta = {
  slug: 'fade-audio',
  added: '2026-12-02',
  name: 'Fade audio in and out',
  category: 'audio',
  summary: 'Add a fade in and a fade out to MP3, WAV, M4A and other audio files, with a choice of fade curve, for many files at once.',
  keywords: ['fade in', 'fade out', 'audio fade', 'fade mp3', 'smooth start', 'smooth ending', 'crossfade curve'],
  accepts: AUDIO_ACCEPT,
  outputs: AUDIO_OUTPUTS,
  wave: 1,
  steps: ['Drop one or more audio files.', 'Set the fade in and fade out lengths and pick a curve.', 'Apply, then download the faded files.'],
  faq: [
    { q: 'Which curve should I use?', a: 'Exponential sounds the most even to the ear because it changes in equal decibel steps. Linear is the classic choice for short fades. Equal power starts quickly and suits crossfades. S-curve is gentle at both ends.' },
    { q: 'Does the fade change the length?', a: 'No. The fades are applied over the first and last seconds of the audio; the length stays the same.' },
  ],
};
