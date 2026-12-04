import type { ToolMeta } from '../../kit/types';
import { AUDIO_ACCEPT } from '../convert-audio/logic';

export const meta: ToolMeta = {
  slug: 'waveform-image',
  added: '2026-12-02',
  name: 'Audio waveform image',
  category: 'audio',
  summary: 'Turn a song, podcast or voice note into a clean waveform image (PNG and SVG) sized for posts, stories and banners.',
  keywords: ['waveform', 'waveform image', 'audio visualizer', 'sound wave image', 'waveform png', 'waveform svg', 'podcast art', 'soundwave art'],
  accepts: AUDIO_ACCEPT,
  outputs: ['image/png', 'image/svg+xml'],
  wave: 1,
  steps: ['Drop an audio file.', 'Pick a size, a style and colours, and edit the title.', 'Save the PNG for posting or the SVG for print and design tools.'],
  faq: [
    { q: 'What is the waveform made from?', a: 'From the decoded audio itself: the loudest sample in each slice of time, scaled so the loudest part of the file fills the height.' },
    { q: 'Which file should I use?', a: 'PNG for social posts and messages. SVG is a vector file, so it stays sharp at any size and opens in Figma, Illustrator and browsers. Text in the SVG uses IBM Plex Mono when installed, otherwise a monospace font.' },
  ],
};
