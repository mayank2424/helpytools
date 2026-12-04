import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'online-tuner',
  added: '2026-12-02',
  name: 'Online tuner',
  category: 'audio',
  summary: 'Tune a guitar, bass, ukulele, violin or any instrument with your microphone: note name, frequency and a cents meter.',
  keywords: ['guitar tuner', 'tuner', 'chromatic tuner', 'bass tuner', 'ukulele tuner', 'violin tuner', 'pitch detector', 'a4 432', 'cents'],
  wave: 1,
  related: 'soundlane',
  steps: ['Press Start and allow the microphone.', 'Pick your instrument, or leave it on chromatic, and play one string or note.', 'Tune until the needle sits in the middle and the note shows "In tune".'],
  faq: [
    { q: 'How accurate is it?', a: 'Pitch is found with the YIN algorithm on about 85 ms of sound at a time, with sub-sample interpolation. On a clean single note it reads to within a cent or two; a noisy room or several notes at once make it less steady.' },
    { q: 'Can I tune to A = 432 Hz or 442 Hz?', a: 'Yes. Set the reference A4 anywhere from 415 to 466 Hz and every note moves with it.' },
    { q: 'Is my microphone recorded?', a: 'No. The sound is analysed live in your browser and nothing is stored or sent. The microphone turns off when you press Stop or leave the page.' },
  ],
  browsers: { needs: 'getUserMedia', note: 'Needs microphone access. Your browser asks only when you press Start.' },
};
