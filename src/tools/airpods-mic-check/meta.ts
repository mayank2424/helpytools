import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'airpods-mic-check',
  added: '2026-12-04',
  name: 'AirPods mic check',
  category: 'mac',
  summary: 'Check which microphone your Mac is really using, record a few seconds and hear it back, and see why AirPods sound worse on calls.',
  keywords: ['airpods mic', 'airpods microphone', 'mic test', 'microphone test mac', 'airpods sound bad on calls', 'bluetooth mic quality', 'zoom mic', 'which mic', 'mic not working'],
  wave: 3,
  related: 'soundlane',
  steps: ['Press Check microphones and allow access when the browser asks. Nothing is recorded until you press Record.', 'Pick an input and watch the meter move as you talk, then record five seconds and play it back.', 'Read the result. If AirPods are the input, try the Mac microphone instead and hear the difference.'],
  faq: [
    { q: 'Why do my AirPods sound worse when I use their microphone?', a: 'While an app uses the AirPods microphone, Bluetooth switches to a hands-free mode that carries sound both ways at a lower quality, so music and voices in your ears get worse too. Using the Mac microphone keeps the AirPods in their high-quality playback mode.' },
    { q: 'How do I make apps use the Mac microphone with AirPods in?', a: 'Open System Settings, Sound, Input and pick the Mac microphone. Many call apps (Zoom, Teams, Slack, Meet) also have their own microphone setting that overrides it.' },
    { q: 'Is the recording sent anywhere?', a: 'No. The five seconds stay in this tab so you can play them back, and are gone when you close it.' },
  ],
  browsers: { needs: 'getUserMedia', note: 'Needs microphone access. Device names appear after you allow it once.' },
};
