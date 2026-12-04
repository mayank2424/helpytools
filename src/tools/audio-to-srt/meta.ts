import type { ToolMeta } from '../../kit/types';

/** Preset of Transcribe audio: SRT output only. */
export const meta: ToolMeta = {
  slug: 'audio-to-srt',
  added: '2026-12-04',
  name: 'Audio to SRT subtitles',
  category: 'audio',
  base: 'transcribe-audio',
  preset: { out: 'srt' },
  summary: 'Turn speech in an audio or video file into an SRT subtitle file with timings, using Whisper on your device.',
  keywords: ['audio to srt', 'video to srt', 'generate srt', 'subtitles from audio', 'speech to srt', 'srt generator'],
  wave: 1,
  steps: ['Download the Whisper model once, then drop an audio or video file.', 'Pick the language, or leave it on auto detect, and press Transcribe.', 'Download the .srt file when the transcript is done.'],
  faq: [
    { q: 'Are the subtitle timings exact?', a: 'Each line gets the start and end time Whisper gives for that piece of speech. They are usually close, but check them and nudge any that drift, for example with Auto captions.' },
    { q: 'Can I get plain text or VTT instead?', a: 'This page saves SRT only. The plain transcript is shown on the page with a copy button, and Transcribe audio offers TXT, SRT and VTT together.' },
    { q: 'Is my recording uploaded?', a: 'No. The Whisper model is downloaded to your browser once and the speech is turned into text on your device.' },
  ],
};
