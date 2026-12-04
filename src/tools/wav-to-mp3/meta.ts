import type { ToolMeta } from '../../kit/types';

/** Preset of Convert audio: WAV in, MP3 out. */
export const meta: ToolMeta = {
  slug: 'wav-to-mp3',
  added: '2026-12-04',
  name: 'WAV to MP3',
  category: 'audio',
  base: 'convert-audio',
  preset: { to: 'mp3' },
  summary: 'Convert WAV recordings to MP3 at the bitrate you choose, many files at once, right in your browser.',
  keywords: ['wav to mp3', 'convert wav to mp3', 'compress wav', 'wave to mp3', 'mp3 converter'],
  wave: 1,
  steps: ['Drop one or more WAV files.', 'MP3 is already picked. Set the bitrate, sample rate and channels if you like.', 'Press Convert, then download the files or one zip.'],
  faq: [
    { q: 'Which bitrate should I pick?', a: '192 kbps, the starting value, suits most music. For speech, 64 to 96 kbps is plenty and much smaller.' },
    { q: 'Will I lose quality?', a: 'MP3 is lossy, so some detail is removed. At 192 kbps and above most people cannot hear the difference for music. Keep the WAV if you still need to edit it.' },
    { q: 'Is my file uploaded?', a: 'No. Everything runs in this browser tab on your device. Nothing is sent anywhere.' },
  ],
};
