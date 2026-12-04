import type { ToolMeta } from '../../kit/types';

/** Preset of Convert audio: M4A in, MP3 out. */
export const meta: ToolMeta = {
  slug: 'm4a-to-mp3',
  added: '2026-12-04',
  name: 'M4A to MP3',
  category: 'audio',
  base: 'convert-audio',
  preset: { to: 'mp3' },
  summary: 'Convert M4A (AAC) files, such as iPhone voice memos, to MP3 in bulk in your browser.',
  keywords: ['m4a to mp3', 'convert m4a', 'aac to mp3', 'voice memo to mp3', 'iphone audio to mp3'],
  wave: 1,
  steps: ['Drop one or more M4A files.', 'MP3 is already picked. Set the bitrate, sample rate and channels if you like.', 'Press Convert, then download the files or one zip.'],
  faq: [
    { q: 'Which bitrate should I pick?', a: '192 kbps, the starting value, suits most music. For speech, 64 to 96 kbps is plenty and much smaller.' },
    { q: 'Will the MP3 sound worse than the M4A?', a: 'Going from one lossy format to another loses a little more detail. At 192 kbps or more it is rarely audible. Pick a higher bitrate to be safe.' },
    { q: 'Is my file uploaded?', a: 'No. Everything runs in this browser tab on your device. Nothing is sent anywhere.' },
  ],
};
