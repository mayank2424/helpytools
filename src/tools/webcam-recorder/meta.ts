import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'webcam-recorder',
  added: '2026-12-04',
  name: 'Webcam recorder',
  category: 'video',
  summary: 'Record video from your webcam with a live preview: pick the camera and microphone, mirror the preview, pause, then watch it back and save it.',
  keywords: ['webcam recorder', 'record webcam', 'camera recorder', 'record video online', 'video recorder', 'record yourself', 'selfie video', 'webcam video', 'video message', 'facecam'],
  outputs: ['video/mp4', 'video/webm'],
  wave: 2,
  steps: ['Press Start camera and allow the camera and microphone.', 'Pick the camera, microphone and quality, then press Record; pause and resume as you go.', 'Press Stop, watch it back and download it.'],
  faq: [
    { q: 'Why does the preview look flipped?', a: 'The preview is mirrored by default, like a mirror, because that feels natural when you look at yourself. The saved video is not mirrored, so text behind you reads the right way round. Untick Mirror the preview to see it as recorded.' },
    { q: 'Which format is the video saved in?', a: 'MP4 when your browser can record it, otherwise WebM. The page says which once the camera is on. Convert video can turn a WebM into MP4.' },
    { q: 'My camera is not in the list. What now?', a: 'Browsers show camera names only after you allow access, so press Start camera first. If it is still missing, close other apps that use the camera and reload the page.' },
  ],
  browsers: { needs: 'getUserMedia', note: 'Needs camera access. Your browser asks only when you press Start camera.' },
};
