import type { ToolMeta } from '../../kit/types';
import { AUDIO_ACCEPT } from '../convert-audio/logic';
import { WHISPER_MB, WHISPER_NAME } from './whisper-files';

export const meta: ToolMeta = {
  slug: 'transcribe-audio',
  added: '2026-12-04',
  name: 'Transcribe audio to text',
  category: 'audio',
  summary: 'Turn speech in an audio or video file into text with Whisper running in your browser, then save it as TXT, SRT or VTT.',
  keywords: ['transcribe', 'transcription', 'speech to text', 'audio to text', 'voice to text', 'whisper', 'voice memo to text', 'mp3 to text', 'subtitles', 'srt', 'vtt', 'dictation'],
  accepts: [...AUDIO_ACCEPT, 'video/mp4', 'video/quicktime', 'video/x-matroska', '.mp4', '.m4v', '.mov', '.mkv'],
  outputs: ['text/plain', 'application/x-subrip', 'text/vtt'],
  wave: 2,
  engine: { name: WHISPER_NAME, approxMB: WHISPER_MB },
  steps: ['Download the Whisper model once, then drop an audio or video file.', 'Leave the language on Detect automatically, or pick it if you know it.', 'Press Transcribe, watch the text appear, then copy it or save TXT, SRT or VTT.'],
  faq: [
    { q: 'Is my recording uploaded?', a: 'No. The Whisper model is downloaded to your browser once and the speech is turned into text on your device. The audio never leaves it.' },
    { q: 'How accurate is it?', a: 'It uses Whisper base, a small model that does well on clear speech in common languages. Strong accents, music, crosstalk and names can come out wrong, so read the text through before you use it.' },
    { q: 'How long does it take?', a: 'It depends on your device. The page works through the recording 30 seconds at a time and shows each piece of text as it is ready, so you can see how fast it is going.' },
    { q: 'Can I make subtitles?', a: 'Yes. Save the SRT or VTT file, or use Auto captions to edit the lines and burn them into a video.' },
  ],
  browsers: { needs: 'WebAssembly', note: 'Works in recent Chrome, Edge, Safari and Firefox. Long recordings need plenty of free memory.' },
};
