import type { ToolMeta } from '../../kit/types';

/** Preset of Convert audio: MP3 in, OGG out. */
export const meta: ToolMeta = {
  slug: 'mp3-to-ogg',
  added: '2026-12-04',
  name: 'MP3 to OGG',
  category: 'audio',
  base: 'convert-audio',
  preset: { to: 'ogg' },
  summary: 'Convert MP3 files to OGG with Opus sound, often smaller at the same quality, where your browser can encode Opus.',
  keywords: ['mp3 to ogg', 'convert mp3 to ogg', 'mp3 to opus', 'ogg converter'],
  wave: 1,
  steps: ['Drop one or more MP3 files.', 'OGG (Opus) is already picked. Set the bitrate, sample rate and channels if you like.', 'Press Convert, then download the files or one zip.'],
  faq: [
    { q: 'Why is OGG not offered in my browser?', a: "OGG here means Opus sound, made with the browser's own Opus encoder. Browsers without one cannot write OGG, and the page says so. MP3, WAV and FLAC work everywhere." },
    { q: 'Which bitrate should I pick?', a: 'Opus sounds good for music from about 128 kbps and for speech from much lower. The bitrate is capped at 256 kbps for Opus.' },
    { q: 'Is my file uploaded?', a: 'No. Everything runs in this browser tab on your device. Nothing is sent anywhere.' },
  ],
};
