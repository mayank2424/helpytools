import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'screen-recorder',
  added: '2026-12-04',
  name: 'Screen recorder',
  category: 'video',
  summary: 'Record your screen, a window or a browser tab, with tab or system sound and your microphone, pause and resume, and save the video on your device.',
  keywords: ['screen recorder', 'record screen', 'screen capture', 'record tab', 'record window', 'screencast', 'screen recording online', 'record my screen', 'loom alternative', 'capture video of screen'],
  outputs: ['video/mp4', 'video/webm'],
  wave: 2,
  steps: ['Choose whether to record sound and your microphone, then press Start recording.', 'Pick a tab, window or screen in your browser\'s share dialog; pause and resume as you go.', 'Press Stop, watch it back and download it.'],
  faq: [
    { q: 'Which format is the recording in?', a: 'MP4 when your browser can record it, otherwise WebM. The page says which before you start. Both play in current browsers; WebM may need VLC or a converter on some older players, and Convert video can turn it into MP4.' },
    { q: 'Why is there no sound from my screen?', a: 'Sharing sound is up to the browser and the system. Chrome and Edge can share a tab\'s sound when you tick the option in their share dialog; whole-screen and window sound depend on your operating system. Your microphone can always be added.' },
    { q: 'Does it work on my phone?', a: 'Most phone and tablet browsers do not let web pages capture the screen, so the page tells you when it is not available. Use a desktop browser instead.' },
    { q: 'Is the recording uploaded?', a: 'No. It is recorded in this tab and stays on your device until you download it. Closing the page discards it.' },
  ],
  browsers: { needs: 'getDisplayMedia', note: 'Needs a desktop browser with screen sharing: Chrome, Edge, Firefox or Safari. Most phones and tablets do not offer it.' },
};
