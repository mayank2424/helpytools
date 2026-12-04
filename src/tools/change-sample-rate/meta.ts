import type { ToolMeta } from '../../kit/types';

/** Preset of Convert audio: WAV at 44.1 kHz picked. */
export const meta: ToolMeta = {
  slug: 'change-sample-rate',
  added: '2026-12-04',
  name: 'Change audio sample rate',
  category: 'audio',
  base: 'convert-audio',
  preset: { to: 'wav', rate: 44100 },
  summary: 'Resample audio to 44.1 kHz, 48 kHz, 32 kHz, 22.05 kHz or 16 kHz and save it as WAV, MP3 or FLAC, in your browser.',
  keywords: ['change sample rate', 'resample audio', '48khz to 44.1khz', '44.1khz to 48khz', '16khz wav', 'sample rate converter'],
  wave: 1,
  steps: ['Drop one or more audio files.', '44.1 kHz and WAV are already picked. Choose another rate or format if you need one.', 'Press Convert, then download the files or one zip.'],
  faq: [
    { q: 'Which sample rate should I use?', a: '44.1 kHz is the CD standard. 48 kHz is usual for video. 16 kHz is common for speech recognition. Check what your device or app asks for.' },
    { q: 'Does a higher sample rate improve the sound?', a: 'No. Raising the rate cannot add detail that is not there; it only makes the file bigger. Lowering it removes the highest frequencies.' },
    { q: 'Why does OGG stay at 48 kHz?', a: 'OGG files here hold Opus sound, which always plays at 48 kHz, whatever rate you pick.' },
    { q: 'Is my file uploaded?', a: 'No. Everything runs in this browser tab on your device. Nothing is sent anywhere.' },
  ],
};
