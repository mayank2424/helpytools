import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'compress-video',
  added: '2026-12-02',
  name: 'Compress video',
  category: 'video',
  summary: 'Shrink videos to a quality level or to a file size you choose, with a resolution cap and frame rate, and see the size before and after.',
  keywords: ['compress', 'shrink', 'reduce size', 'smaller video', 'make video smaller', 'video compressor', 'target size', 'bitrate', 'email', 'attachment limit', 'mp4'],
  accepts: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska', '.mp4', '.m4v', '.mov', '.webm', '.mkv'],
  outputs: ['video/mp4', 'video/webm'],
  wave: 1,
  steps: ['Drop one or more videos.', 'Pick a quality, or type the file size you need (for example your attachment limit).', 'Press Compress and compare the sizes in the statement.'],
  faq: [
    { q: 'How does "target size" work?', a: 'HelpyTools divides the size you ask for by the video’s length to get a bitrate, keeps a little room for the sound and the container, and encodes at that rate. If the first pass still comes out over the target, it encodes once more at a lower rate.' },
    { q: 'What if the result is bigger than my original?', a: 'That happens when the original is already very efficiently compressed. The page tells you plainly when it happens, and you can keep your original, or choose a smaller resolution or quality.' },
    { q: 'What size should I pick for a chat app or email?', a: 'Use the attachment limit of the service you are sending to; limits differ between services and plans and change over time, so check theirs. The quick picks are just common round numbers.' },
  ],
  browsers: { needs: 'WebCodecs', note: 'Works in recent Chrome, Edge, Safari and Firefox.' },
};
