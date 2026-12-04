import type { ToolMeta } from '../../kit/types';

/** Preset of Rotate video: horizontal flip picked. */
export const meta: ToolMeta = {
  slug: 'flip-video',
  added: '2026-12-04',
  name: 'Flip video',
  category: 'video',
  base: 'rotate-video',
  preset: { turn: 'fh' },
  summary: 'Mirror a video left to right (or flip it upside down) to fix selfie camera footage, right in your browser.',
  keywords: ['flip video', 'mirror video', 'flip video horizontally', 'mirror selfie video', 'reverse mirror video'],
  wave: 1,
  steps: ['Drop one or more videos.', 'Flip horizontally is already picked; the preview shows the result. Pick Flip vertically to turn it upside down instead.', 'Press Rotate, then download the flipped files.'],
  faq: [
    { q: 'Is the video re-encoded?', a: 'Yes. A flip changes every frame, so the video is always encoded again at high quality. The sound is kept.' },
    { q: 'Can I flip and rotate at the same time?', a: 'Flip vertically is a mirror plus a half turn. For other combinations, run the file through twice.' },
    { q: 'Is my file uploaded?', a: 'No. Everything runs in this browser tab on your device. Nothing is sent anywhere.' },
  ],
};
