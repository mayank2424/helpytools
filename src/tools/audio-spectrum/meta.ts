import type { ToolMeta } from '../../kit/types';
import { AUDIO_ACCEPT } from '../convert-audio/logic';

export const meta: ToolMeta = {
  slug: 'audio-spectrum',
  added: '2026-12-02',
  name: 'Audio spectrum analyser',
  category: 'audio',
  summary: 'See the live frequency spectrum and a scrolling spectrogram of an audio file or your microphone, with a peak frequency readout.',
  keywords: ['spectrum analyzer', 'spectrogram', 'frequency analyzer', 'fft', 'audio analyzer', 'real time analyzer', 'rta', 'peak frequency', 'hum', 'feedback frequency'],
  accepts: AUDIO_ACCEPT,
  wave: 1,
  related: 'soundlane',
  steps: ['Choose a file to play, or press Start microphone.', 'Watch the spectrum (loudness by frequency) and the spectrogram scroll.', 'Read the peak frequency and note, and change the FFT size for finer detail.'],
  faq: [
    { q: 'What does the FFT size change?', a: 'A larger FFT splits the spectrum into narrower bands (finer frequency detail) but reacts more slowly. At 48 kHz, 4096 points gives bands of about 11.7 Hz.' },
    { q: 'What can I use it for?', a: 'Finding a hum or feedback frequency, checking what a recording contains above or below hearing range, tuning, or just watching music.' },
    { q: 'Is the microphone recorded?', a: 'No. The sound is analysed live in your browser and never stored or sent. The microphone turns off when you press Stop or leave the page.' },
  ],
};
