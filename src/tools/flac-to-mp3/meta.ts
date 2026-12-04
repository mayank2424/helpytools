import type { ToolMeta } from '../../kit/types';

/** Preset of Convert audio: FLAC in, MP3 out. */
export const meta: ToolMeta = {
  slug: 'flac-to-mp3',
  added: '2026-12-04',
  name: 'FLAC to MP3',
  category: 'audio',
  base: 'convert-audio',
  preset: { to: 'mp3' },
  summary: 'Convert lossless FLAC music to MP3 for phones, cars and players, many files at once, in your browser.',
  keywords: ['flac to mp3', 'convert flac', 'lossless to mp3', 'flac converter'],
  wave: 1,
  steps: ['Drop one or more FLAC files.', 'MP3 is already picked. Set the bitrate, sample rate and channels if you like.', 'Press Convert, then download the files or one zip.'],
  faq: [
    { q: 'Which bitrate should I pick?', a: '192 kbps, the starting value, suits most music. For speech, 64 to 96 kbps is plenty and much smaller.' },
    { q: 'Should I delete the FLAC afterwards?', a: 'Keep it if you can. FLAC is lossless, so it is the copy to convert from again later. MP3 removes detail for a much smaller file.' },
    { q: 'Is my file uploaded?', a: 'No. Everything runs in this browser tab on your device. Nothing is sent anywhere.' },
  ],
};
