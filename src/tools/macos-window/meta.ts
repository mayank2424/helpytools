import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Screenshot framer: macOS frame (also the base default).
 */
export const meta: ToolMeta = {
  slug: 'macos-window',
  added: '2026-12-04',
  name: 'macOS window frame',
  category: 'image',
  base: 'screenshot-framer',
  preset: { frame: 'mac' },
  summary: 'Wrap a screenshot in a macOS style window with the three title bar dots, rounded corners and a soft shadow, as a PNG.',
  keywords: ['macos window', 'mac window frame', 'mac screenshot frame', 'traffic lights', 'app screenshot mockup', 'mac mockup'],
  wave: 1,
  steps: ['Drop an app screenshot.', 'The macOS frame is already on. Add a window title, pick light or dark, and a background.', 'Download the PNG.'],
  faq: [
    { q: 'Can I add a window title?', a: 'Yes. Type it in Address or title and it is drawn in the middle of the title bar. Leave it empty for none.' },
    { q: 'Can I export without a background?', a: 'Yes. Pick Transparent as the background and the PNG keeps clear corners around the window.' },
    { q: 'Is my screenshot uploaded?', a: 'No. The frame is drawn on a canvas in this tab. Nothing leaves your device.' },
  ],
};
