import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'burn-subtitles',
  added: '2026-12-04',
  name: 'Burn subtitles into video',
  category: 'video',
  summary: 'Add an .srt or .vtt subtitle file to a video so the words are drawn into the picture, with size, position and a background box.',
  keywords: ['subtitles', 'captions', 'hardsub', 'burn in', 'open captions', 'srt', 'vtt', 'add subtitles', 'caption video', 'reels captions'],
  accepts: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska', '.mp4', '.m4v', '.mov', '.webm', '.mkv'],
  outputs: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska'],
  wave: 2,
  steps: ['Drop a video, then add its .srt or .vtt file (or paste the subtitles).', 'Pick the size, top or bottom, and whether the words sit on a dark box. The preview shows it live.', 'Press Burn subtitles and download the video.'],
  faq: [
    { q: 'What is the difference between burned in and normal subtitles?', a: 'Normal subtitles are a separate track that players can turn on or off. Burned in subtitles are part of the picture, so they show everywhere, including apps that ignore subtitle tracks, but they cannot be turned off.' },
    { q: 'Which subtitle files work?', a: 'SubRip (.srt) and WebVTT (.vtt). Styling tags such as <i> are removed and the text is drawn in one clean style.' },
    { q: 'I do not have a subtitle file. Can HelpyTools make one?', a: 'Transcribe audio turns speech into text you can save as .srt, then you can burn that file in here.' },
  ],
  browsers: { needs: 'WebCodecs', note: 'Works in recent Chrome, Edge, Safari and Firefox.' },
};
