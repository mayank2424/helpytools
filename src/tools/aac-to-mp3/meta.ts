import type { ToolMeta } from '../../kit/types';

/** Preset of Convert audio: AAC in, MP3 out. */
export const meta: ToolMeta = {
  slug: 'aac-to-mp3',
  added: '2026-12-04',
  name: 'AAC to MP3',
  category: 'audio',
  base: 'convert-audio',
  preset: { to: 'mp3' },
  summary: 'Convert raw AAC audio files to MP3 that plays everywhere, many at once, right in your browser.',
  keywords: ['aac to mp3', 'convert aac', 'aac converter', 'adts to mp3'],
  wave: 1,
  steps: ['Drop one or more AAC files.', 'MP3 is already picked. Set the bitrate, sample rate and channels if you like.', 'Press Convert, then download the files or one zip.'],
  faq: [
    { q: 'Which bitrate should I pick?', a: '192 kbps, the starting value, suits most music. For speech, 64 to 96 kbps is plenty and much smaller.' },
    { q: 'Will the MP3 sound worse than the AAC?', a: 'Going from one lossy format to another loses a little more detail. At 192 kbps or more it is rarely audible.' },
    { q: 'Is my file uploaded?', a: 'No. Everything runs in this browser tab on your device. Nothing is sent anywhere.' },
  ],
};
