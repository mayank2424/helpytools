import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'mute-video',
  added: '2026-12-02',
  name: 'Mute video',
  category: 'video',
  summary: 'Remove the sound from videos without re-encoding the picture, so it is fast and the quality stays exactly the same.',
  keywords: ['mute', 'remove audio', 'remove sound', 'silent video', 'strip audio', 'no sound', 'delete audio track'],
  accepts: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska', '.mp4', '.m4v', '.mov', '.webm', '.mkv'],
  outputs: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska'],
  wave: 1,
  steps: ['Drop one or more videos.', 'Press Remove sound.', 'Download the silent copies.'],
  faq: [
    { q: 'Does muting lower the video quality?', a: 'No. The video track is copied as it is into a new file of the same format; only the sound track is left out.' },
    { q: 'Can I keep the sound as a separate file?', a: 'Yes: use Extract audio on the same video to save the sound as M4A, MP3 or WAV.' },
  ],
  browsers: { needs: 'WebCodecs', note: 'Works in recent Chrome, Edge, Safari and Firefox.' },
};
