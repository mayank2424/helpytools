import type { ToolMeta } from '../../kit/types';
import { AUDIO_ACCEPT, AUDIO_OUTPUTS } from '../convert-audio/logic';

export const meta: ToolMeta = {
  slug: 'reverse-audio',
  added: '2026-12-02',
  name: 'Reverse audio',
  category: 'audio',
  summary: 'Play any MP3, WAV, M4A or OGG file backwards: reverse the audio of one file or many and download the result.',
  keywords: ['reverse audio', 'backwards audio', 'play backwards', 'reverse mp3', 'reverse song', 'backmasking'],
  accepts: AUDIO_ACCEPT,
  outputs: AUDIO_OUTPUTS,
  wave: 1,
  steps: ['Drop one or more audio files.', 'Pick the output format, or keep the original.', 'Reverse, then listen and download.'],
  faq: [
    { q: 'Is anything else changed?', a: 'No. The samples are played in reverse order; length, sample rate and channels stay the same. Lossy formats are re-encoded at a high bitrate.' },
    { q: 'Can I hear hidden messages?', a: 'You can hear exactly what the recording sounds like backwards. Whether there is a message in it is up to your ears.' },
  ],
};
