import type { ToolMeta } from '../../kit/types';
import { AUDIO_ACCEPT } from '../convert-audio/logic';

export const meta: ToolMeta = {
  slug: 'bpm-finder',
  added: '2026-12-02',
  name: 'BPM finder',
  category: 'audio',
  summary: 'Find the tempo of a song in beats per minute from an audio file, or tap along to measure it yourself.',
  keywords: ['bpm', 'tempo finder', 'bpm detector', 'beats per minute', 'song tempo', 'tap tempo', 'bpm counter', 'dj'],
  accepts: AUDIO_ACCEPT,
  wave: 1,
  steps: ['Drop a song, or tap along with the Tap button.', 'HelpyTools finds the beat with onset detection and autocorrelation.', 'Read the BPM, and the half and double tempos in case the beat feels different to you.'],
  faq: [
    { q: 'How does it work?', a: 'The audio is turned into an onset curve (how much the spectrum jumps at each moment), and the curve is compared with delayed copies of itself. The delay that lines up best, checked over several beats, is the beat length.' },
    { q: 'Why does it say 70 when the song feels like 140?', a: 'Half and double tempos fit the same beat, so detectors sometimes pick the other one. The page lists both alternatives; pick the one that matches how you count it.' },
    { q: 'Which songs work best?', a: 'Music with a steady beat, such as pop, rock, hip hop and dance. Songs with tempo changes, rubato or no drums give a rough average at best.' },
  ],
};
