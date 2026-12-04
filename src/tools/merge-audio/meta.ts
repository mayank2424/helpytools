import type { ToolMeta } from '../../kit/types';
import { AUDIO_ACCEPT, AUDIO_OUTPUTS } from '../convert-audio/logic';

export const meta: ToolMeta = {
  slug: 'merge-audio',
  added: '2026-12-02',
  name: 'Merge audio files',
  category: 'audio',
  summary: 'Join MP3, WAV, M4A, OGG and FLAC files into one track in the order you choose, with optional gaps or crossfades.',
  keywords: ['join audio', 'combine audio', 'merge mp3', 'audio joiner', 'concatenate audio', 'crossfade', 'stitch audio', 'combine songs'],
  accepts: AUDIO_ACCEPT,
  outputs: AUDIO_OUTPUTS,
  wave: 1,
  steps: ['Drop two or more audio files.', 'Put them in order and choose a gap or a crossfade.', 'Merge, listen, and download one file.'],
  faq: [
    { q: 'Can I mix formats and sample rates?', a: 'Yes. Every file is decoded, brought to the highest sample rate and channel count among them, then joined and encoded once.' },
    { q: 'How does the crossfade work?', a: 'Neighbouring files overlap by the crossfade length with an equal-power curve, so the loudness stays even through the join. A crossfade is never longer than half of the shorter file.' },
  ],
};
