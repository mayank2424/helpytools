import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'gif-to-video',
  added: '2026-12-02',
  name: 'GIF to video',
  category: 'video',
  summary: 'Turn animated GIFs into MP4 or WebM videos that are usually far smaller, with the frame timing kept and the loop setting reported.',
  keywords: ['gif to mp4', 'gif to webm', 'gif to video', 'convert gif', 'animated gif', 'smaller gif', 'gif converter'],
  accepts: ['image/gif', '.gif'],
  outputs: ['video/mp4', 'video/webm'],
  wave: 1,
  steps: ['Drop one or more animated GIFs.', 'Pick MP4 or WebM, a background and how many times to play it through.', 'Press Convert and download the videos.'],
  faq: [
    { q: 'Why is the video so much smaller than the GIF?', a: 'GIF stores every frame with an old, simple compression and only 256 colours. Video codecs such as H.264 store only what changes between frames, which usually takes a fraction of the space.' },
    { q: 'Does the video loop like the GIF?', a: 'Video files have no loop setting, so the statement tells you how the GIF was set to loop. Turn on looping in your player or web page, or choose to play the animation through several times in the video.' },
    { q: 'What happens to transparent parts?', a: 'Video has no transparency here, so transparent areas are filled with the background colour you pick.' },
  ],
  browsers: { needs: 'WebCodecs', note: 'Works in recent Chrome, Edge, Safari and Firefox.' },
};
