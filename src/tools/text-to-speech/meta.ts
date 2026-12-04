import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'text-to-speech',
  added: '2026-12-02',
  name: 'Text to speech',
  category: 'text',
  summary: 'Read text aloud with the voices already on your device, choose the voice, speed and pitch, and follow along as each word is highlighted.',
  keywords: ['read aloud', 'tts', 'speak text', 'voice reader', 'speech synthesis', 'listen to text', 'proofread by ear', 'narrate'],
  accepts: ['.txt', '.md', '.docx', 'text/plain', 'text/markdown'],
  wave: 1,
  steps: [
    'Paste text or open a .txt, .md or .docx file.',
    'Pick a voice, then set the speed and pitch.',
    'Press Speak. The word being read is highlighted where your browser reports it; pause, resume or stop at any time.',
  ],
  faq: [
    { q: 'Can I download the audio?', a: 'No. Browsers play speech synthesis voices straight to your speakers and give web pages no way to record them to a file, so this tool cannot offer a download. It never sends your text to a server either.' },
    { q: 'Why are the voices different on my other device?', a: 'The voices come from your operating system and browser. macOS, iOS, Windows, Android and ChromeOS each ship their own set, and you can usually add more in the system\'s speech or accessibility settings.' },
    { q: 'Why is no word highlighted with some voices?', a: 'Highlighting relies on word boundary events, which some voices and browsers do not send (several network voices in Chrome, for example). Speech still works; the highlight just stays on the current sentence.' },
  ],
  browsers: { needs: 'speechSynthesis', note: 'Uses the voices built into your device and browser. Browsers cannot save speech synthesis audio to a file, so there is no download.' },
};
