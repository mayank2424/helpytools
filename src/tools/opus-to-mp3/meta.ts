import type { ToolMeta } from '../../kit/types';

/** Preset of Convert audio: Opus in, MP3 out. */
export const meta: ToolMeta = {
  slug: 'opus-to-mp3',
  added: '2026-12-04',
  name: 'Opus to MP3',
  category: 'audio',
  base: 'convert-audio',
  preset: { to: 'mp3' },
  summary: 'Convert Opus audio, such as voice messages saved from chat apps, to MP3 in your browser.',
  keywords: ['opus to mp3', 'convert opus', 'voice message to mp3', 'opus converter'],
  wave: 1,
  steps: ['Drop one or more Opus files.', 'MP3 is already picked. Set the bitrate, sample rate and channels if you like.', 'Press Convert, then download the files or one zip.'],
  faq: [
    { q: 'Which bitrate should I pick for voice messages?', a: 'For speech, 64 to 96 kbps is plenty and keeps files small. For music, use 192 kbps.' },
    { q: 'Why convert Opus at all?', a: 'Some players, cars and editors cannot open .opus files. MP3 plays nearly everywhere.' },
    { q: 'Is my file uploaded?', a: 'No. Everything runs in this browser tab on your device. Nothing is sent anywhere.' },
  ],
};
