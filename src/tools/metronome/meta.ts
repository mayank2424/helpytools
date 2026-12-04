import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'metronome',
  added: '2026-12-02',
  name: 'Metronome',
  category: 'audio',
  summary: 'A precise online metronome from 20 to 300 BPM with tap tempo, time signatures, an accented first beat and a visual beat.',
  keywords: ['metronome', 'bpm', 'click track', 'tap tempo', 'tempo', 'beat', 'practice', 'time signature', '6/8', 'drum'],
  wave: 1,
  steps: ['Set the tempo with the slider, the number or by tapping.', 'Pick a time signature and subdivisions.', 'Press Start and play along with the clicks and the flashing beat.'],
  faq: [
    { q: 'How accurate is the timing?', a: 'Clicks are scheduled ahead on the Web Audio clock, which runs on the audio hardware, instead of on page timers. Each click lands exactly one beat after the last, so it does not drift even if the page is busy.' },
    { q: 'How does tap tempo work?', a: 'Tap the button or press T in time with the music. HelpyTools averages your last eight taps; pause for two seconds to start over.' },
    { q: 'Which beats are accented in 6/8 or 7/8?', a: 'Beat one gets the strongest click. In compound and odd meters the start of each group gets a medium click: 1 and 4 in 6/8, and 1, 3 and 5 in 7/8 counted 2+2+3.' },
  ],
};
