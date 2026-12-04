import type { ToolMeta } from '../../kit/types';

/** Preset of Convert audio: MP3 in, WAV out. */
export const meta: ToolMeta = {
  slug: 'mp3-to-wav',
  added: '2026-12-04',
  name: 'MP3 to WAV',
  category: 'audio',
  base: 'convert-audio',
  preset: { to: 'wav' },
  summary: 'Convert MP3 files to uncompressed WAV for editors, samplers and devices that need WAV, in bulk in your browser.',
  keywords: ['mp3 to wav', 'convert mp3 to wav', 'mp3 to wave', 'wav converter'],
  wave: 1,
  steps: ['Drop one or more MP3 files.', 'WAV is already picked. Set the sample rate and channels if you like.', 'Press Convert, then download the files or one zip.'],
  faq: [
    { q: 'Does MP3 to WAV improve the sound?', a: 'No. The WAV holds exactly what the MP3 decodes to, so it sounds the same. It is just uncompressed, which some editors and devices need.' },
    { q: 'Why is the WAV so much bigger?', a: 'WAV stores every sample without compression, so CD quality stereo WAV (1,411 kbps) is about 7 to 11 times the size of a 192 to 128 kbps MP3.' },
    { q: 'Is my file uploaded?', a: 'No. Everything runs in this browser tab on your device. Nothing is sent anywhere.' },
  ],
};
