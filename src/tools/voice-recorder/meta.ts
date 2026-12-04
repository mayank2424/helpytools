import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'voice-recorder',
  added: '2026-12-02',
  name: 'Voice recorder',
  category: 'audio',
  summary: 'Record your voice or any sound with your microphone, with a level meter and pause, then save it as WebM, WAV or MP3.',
  keywords: ['voice recorder', 'audio recorder', 'record audio', 'microphone recorder', 'voice memo', 'record voice online', 'dictaphone', 'mic test'],
  outputs: ['audio/webm', 'audio/mp4', 'audio/wav', 'audio/mpeg'],
  wave: 1,
  related: 'soundlane',
  steps: ['Press Record and allow the microphone when your browser asks.', 'Watch the level meter; pause and resume as you go.', 'Stop, listen back, and save as the original recording, WAV or MP3.'],
  faq: [
    { q: 'Where is my recording stored?', a: 'Only in this tab until you save it. Nothing is uploaded, and closing the page discards it, so download it first.' },
    { q: 'Which format is the recording in?', a: 'The browser records with its own encoder: WebM with Opus in Chrome, Edge, Firefox and current Safari, or M4A where WebM is not available. You can also save it as WAV (lossless, large) or MP3 (works everywhere).' },
    { q: 'The browser did not ask for the microphone. What now?', a: 'If you blocked it before, the browser remembers. Open the site settings (the icon next to the address bar), allow the microphone, and press Record again.' },
  ],
  browsers: { needs: 'MediaRecorder', note: 'Needs microphone access. Your browser asks only when you press Record.' },
};
