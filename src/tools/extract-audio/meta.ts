import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'extract-audio',
  added: '2026-12-02',
  name: 'Extract audio from video',
  category: 'video',
  summary: 'Save the sound from a video as M4A (copied without re-encoding when it is AAC), MP3 or WAV, for many videos at once.',
  keywords: ['extract audio', 'video to mp3', 'mp4 to mp3', 'video to audio', 'rip audio', 'get sound', 'm4a', 'wav', 'aac', 'soundtrack'],
  accepts: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska', '.mp4', '.m4v', '.mov', '.webm', '.mkv'],
  outputs: ['audio/mp4', 'audio/mpeg', 'audio/wav'],
  wave: 1,
  related: 'soundlane',
  steps: ['Drop one or more videos.', 'Pick M4A, MP3 or WAV.', 'Press Extract and download the sound.'],
  faq: [
    { q: 'Which format keeps the best quality?', a: 'M4A. Most MP4 and MOV videos store their sound as AAC, and M4A holds AAC as it is, so the sound is copied bit for bit. MP3 and WAV re-encode it (WAV is uncompressed, so it is large but lossless from the decoded sound).' },
    { q: 'Why is my WebM sound re-encoded for M4A?', a: 'WebM videos usually carry Opus sound, which M4A players expect as AAC, so it is converted.' },
  ],
  browsers: { needs: 'WebCodecs', note: 'Works in recent Chrome, Edge, Safari and Firefox. MP3 uses a small bundled encoder.' },
};
