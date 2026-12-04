import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'timecode-calculator',
  added: '2026-12-04',
  name: 'Timecode calculator',
  category: 'video',
  summary: 'Add up clip lengths in timecode, one per line, at 23.976, 24, 25, 29.97, 30, 50, 59.94 or 60 fps, and get the total as timecode, frames and running time.',
  keywords: ['timecode calculator', 'add timecode', 'timecode to frames', 'frames to timecode', 'clip duration', 'edit duration', 'runtime calculator', 'smpte timecode', 'film runtime', 'frame calculator'],
  wave: 1,
  steps: [
    'Pick the frame rate of your edit.',
    'Type one timecode per line, as HH:MM:SS:FF. Start a line with a minus to take it away.',
    'Read the total as timecode, frames and running time, and copy it.',
  ],
  faq: [
    { q: 'What format do I type?', a: 'Hours, minutes, seconds and frames separated by colons, like 00:01:23:12. Shorter forms work too: 23:12 means 23 seconds and 12 frames.' },
    { q: 'Does it support drop frame timecode?', a: 'No. It counts in non drop frame timecode, where 29.97 fps counts 30 frames per second of timecode and 23.976 counts 24. The running time shown is the real time, worked out from the exact frame rate, so the two can differ slightly at those rates.' },
    { q: 'Why does the running time differ from the timecode at 23.976?', a: 'At 23.976 fps each frame lasts a little longer than at 24, so one hour of timecode (86,400 frames) really lasts about 3.6 seconds more than an hour.' },
  ],
};
