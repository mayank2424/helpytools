import type { ToolMeta } from '../../kit/types';

/** Preset of Extract audio from video: MP3 picked. */
export const meta: ToolMeta = {
  slug: 'video-to-mp3',
  added: '2026-12-04',
  name: 'Video to MP3',
  category: 'video',
  base: 'extract-audio',
  preset: { to: 'mp3' },
  summary: 'Save the sound from MP4, MOV, WebM or MKV videos as MP3 at 192 kbps, many videos at once, in your browser.',
  keywords: ['video to mp3', 'mp4 to mp3', 'mov to mp3', 'extract mp3 from video', 'convert video to mp3'],
  wave: 1,
  steps: ['Drop one or more videos.', 'MP3 is already picked as the format.', 'Press Extract and download the MP3 files.'],
  faq: [
    { q: 'What quality is the MP3?', a: 'It is encoded at 192 kbps. The sound is decoded and encoded again, so it is never a bit for bit copy of the original sound track.' },
    { q: 'Is there a format that keeps the original sound exactly?', a: 'Yes. Pick M4A: when the video already has AAC sound, as most MP4 and MOV files do, it is copied without re-encoding.' },
    { q: 'Is my file uploaded?', a: 'No. Everything runs in this browser tab on your device. Nothing is sent anywhere.' },
  ],
};
