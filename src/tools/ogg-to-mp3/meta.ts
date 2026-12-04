import type { ToolMeta } from '../../kit/types';

/** Preset of Convert audio: OGG in, MP3 out. */
export const meta: ToolMeta = {
  slug: 'ogg-to-mp3',
  added: '2026-12-04',
  name: 'OGG to MP3',
  category: 'audio',
  base: 'convert-audio',
  preset: { to: 'mp3' },
  summary: 'Convert OGG files (Vorbis or Opus sound) to MP3 that plays on almost any device, in your browser.',
  keywords: ['ogg to mp3', 'convert ogg', 'vorbis to mp3', 'oga to mp3', 'ogg converter'],
  wave: 1,
  steps: ['Drop one or more OGG files.', 'MP3 is already picked. Set the bitrate, sample rate and channels if you like.', 'Press Convert, then download the files or one zip.'],
  faq: [
    { q: 'Which bitrate should I pick?', a: '192 kbps, the starting value, suits most music. For speech, 64 to 96 kbps is plenty and much smaller.' },
    { q: 'Why convert OGG at all?', a: 'Some phones, cars and editors cannot play OGG. MP3 plays nearly everywhere. Going from one lossy format to another loses a little detail, so pick 192 kbps or more.' },
    { q: 'Is my file uploaded?', a: 'No. Everything runs in this browser tab on your device. Nothing is sent anywhere.' },
  ],
};
