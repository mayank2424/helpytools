import type { ToolMeta } from '../../kit/types';
import { AUDIO_ACCEPT, AUDIO_OUTPUTS } from '../convert-audio/logic';

export const meta: ToolMeta = {
  slug: 'change-volume',
  added: '2026-12-02',
  name: 'Change audio volume',
  category: 'audio',
  summary: 'Make audio louder or quieter by decibels, or normalise to a peak level or a loudness target in LUFS, with a clipping warning.',
  keywords: ['volume booster', 'make louder', 'make quieter', 'normalize audio', 'normalise', 'loudness', 'lufs', 'gain', 'amplify', 'increase volume mp3'],
  accepts: AUDIO_ACCEPT,
  outputs: AUDIO_OUTPUTS,
  wave: 1,
  related: 'soundlane',
  steps: ['Drop audio files to see their peak level and loudness.', 'Choose a gain in dB, a peak target, or a loudness target.', 'Apply and download. The statement shows the levels before and after.'],
  faq: [
    { q: 'How is loudness measured?', a: 'With integrated loudness from ITU-R BS.1770-4, the same method as EBU R 128: K-weighted, in 400 ms blocks, with an absolute gate at -70 LUFS and a relative gate 10 LU below the average. A mono file is measured as one channel.' },
    { q: 'What is the difference between peak and loudness normalising?', a: 'Peak normalising raises or lowers the whole file so its loudest sample reaches the target, for example -1 dBFS. Loudness normalising matches how loud it sounds on average, which is what streaming services do.' },
    { q: 'Why does it warn about clipping?', a: 'Samples above 0 dBFS cannot be stored in MP3, WAV or other formats and get cut off, which sounds harsh. Keep "Stop at -1 dBFS" on, or lower the gain.' },
  ],
};
