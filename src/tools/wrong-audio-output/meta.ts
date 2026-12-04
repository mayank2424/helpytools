import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'wrong-audio-output',
  added: '2026-12-04',
  name: 'Sound on the wrong device',
  category: 'mac',
  summary: 'Sound coming out of the wrong speakers or headphones on your Mac? Play a left and right test sound on each output, then follow the fixes in order.',
  keywords: ['wrong audio output', 'sound wrong device', 'mac sound output', 'airpods not playing', 'no sound mac', 'speaker test', 'left right test', 'audio output mac', 'sound going to monitor'],
  wave: 3,
  related: 'soundlane',
  steps: ['Play the test sound on the left, the right and both sides to hear where it comes out.', 'Press Find my outputs to play it on each device one by one (in browsers that allow it).', 'Work down the fixes until the sound comes out where you want it.'],
  faq: [
    { q: 'Why does the test play through a device I did not pick?', a: 'Pages play through the browser, and the browser normally follows the Mac output in System Settings, Sound. If you hear it somewhere unexpected, that device is the current Mac output.' },
    { q: 'Why can I not pick a device here in Safari?', a: 'Choosing an output for a single page needs a browser feature that Chrome and Edge have and Safari does not. In Safari the test sound plays on the Mac output, which is still enough to tell where the sound is going.' },
    { q: 'Why does HelpyTools ask for the microphone to list devices?', a: 'Browsers hide device names until a page has been allowed to use the microphone once. HelpyTools opens it only to read the names and closes it straight away. Nothing is recorded.' },
  ],
  browsers: { needs: 'setSinkId', note: 'Picking an output per device works in Chrome and Edge. Other browsers play the test on the current Mac output.' },
};
