import type { ToolMeta } from '../../kit/types';

/** Preset of Convert video: MKV in, MP4 out. */
export const meta: ToolMeta = {
  slug: 'mkv-to-mp4',
  added: '2026-12-04',
  name: 'MKV to MP4',
  category: 'video',
  base: 'convert-video',
  preset: { to: 'mp4' },
  summary: 'Turn MKV videos into MP4 (H.264) files that play on phones, TVs and editors, right in your browser.',
  keywords: ['mkv to mp4', 'convert mkv', 'matroska to mp4', 'mkv converter', 'play mkv on iphone'],
  wave: 1,
  steps: ['Drop one or more MKV files.', 'MP4 (H.264) is already picked as the output.', 'Press Convert, then download the MP4 files or a zip.'],
  faq: [
    { q: 'Is the video re-encoded?', a: 'Only when it has to be. If the MKV holds H.264 video and sound MP4 can carry, it is copied as it is. Other video, such as VP9 or AV1, is re-encoded to H.264.' },
    { q: 'Why does MP4 play in more places than MKV?', a: 'Phones, TVs, browsers and editors almost all play H.264 in MP4. MKV support varies a lot between devices and apps.' },
    { q: 'Is my file uploaded?', a: 'No. Everything runs in this browser tab on your device. Nothing is sent anywhere.' },
  ],
};
