import type { ToolMeta } from '../../kit/types';
import { WHISPER_MB, WHISPER_NAME } from '../transcribe-audio/whisper-files';

export const meta: ToolMeta = {
  slug: 'auto-captions',
  added: '2026-12-04',
  name: 'Auto captions',
  category: 'video',
  summary: 'Make captions for a video with Whisper running in your browser, fix the words and times, then save SRT or VTT or burn them into the video.',
  keywords: ['auto captions', 'automatic subtitles', 'caption generator', 'subtitle generator', 'video to text', 'whisper', 'srt', 'vtt', 'burn captions', 'reels captions', 'add captions to video', 'speech to subtitles'],
  accepts: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska', '.mp4', '.m4v', '.mov', '.webm', '.mkv'],
  outputs: ['application/x-subrip', 'text/vtt', 'video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska'],
  wave: 2,
  engine: { name: WHISPER_NAME, approxMB: WHISPER_MB },
  steps: ['Download the Whisper model once, then drop a video.', 'Press Make captions. Fix any words or times in the list; the preview shows them on the video.', 'Save SRT and VTT, or burn the captions into the picture and download the video.'],
  faq: [
    { q: 'Is my video uploaded?', a: 'No. The sound is read and transcribed on your device with Whisper base, and burning the captions uses your browser\'s own video encoder.' },
    { q: 'How good are the captions?', a: 'Good on clear speech in common languages. Names, jargon, music and people talking over each other can come out wrong, which is why every line can be edited before you save.' },
    { q: 'What is the difference between saving and burning?', a: 'An SRT or VTT file is a separate track that players and sites such as YouTube can turn on or off. Burning draws the words into the picture, so they show everywhere but cannot be turned off.' },
  ],
  browsers: { needs: 'WebCodecs', note: 'Captions work in recent Chrome, Edge, Safari and Firefox. Burning them in needs WebCodecs video encoding.' },
};
