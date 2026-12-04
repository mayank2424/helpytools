import type { ToolMeta } from '../../kit/types';

/** Preset of Compress video: target size 10 MB. */
export const meta: ToolMeta = {
  slug: 'compress-video-to-10mb',
  added: '2026-12-04',
  name: 'Compress video to 10 MB',
  category: 'video',
  base: 'compress-video',
  preset: { size: 10 },
  summary: 'Shrink a video to 10 MB or less for chat apps and uploads with a small limit. Runs in your browser.',
  keywords: ['compress video to 10mb', '10mb video', 'reduce video size', 'shrink video', 'video under 10mb'],
  wave: 1,
  steps: ['Drop one or more videos.', 'Target file size is already set to 10 MB. Check the estimate, and change the resolution if you like.', 'Press Compress, then download the smaller files.'],
  faq: [
    { q: 'Will the video still look good at 10 MB?', a: 'That depends on its length. HelpyTools divides 10 MB by the length to get a bitrate and lowers the resolution when needed. The page shows an estimate first and warns when the target is too small for a usable picture.' },
    { q: 'What if it still comes out over the target?', a: 'HelpyTools encodes again at a lower rate when the first pass is too big. If the result is still over, the page tells you by how much; try a lower resolution.' },
    { q: 'Is my file uploaded?', a: 'No. Everything runs in this browser tab on your device. Nothing is sent anywhere.' },
  ],
};
