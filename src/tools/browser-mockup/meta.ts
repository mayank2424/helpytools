import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Screenshot framer: browser frame.
 */
export const meta: ToolMeta = {
  slug: 'browser-mockup',
  added: '2026-12-04',
  name: 'Browser mockup',
  category: 'image',
  base: 'screenshot-framer',
  preset: { frame: 'browser' },
  summary: 'Put a website screenshot in a clean browser window with an address bar, padding and a shadow, ready for slides or social posts.',
  keywords: ['browser mockup', 'website screenshot mockup', 'browser frame', 'browser window', 'safari mockup', 'chrome mockup'],
  wave: 1,
  steps: ['Drop a website screenshot.', 'The browser frame is already on. Type the address to show, pick light or dark, and a background.', 'Download the PNG.'],
  faq: [
    { q: 'What does the frame look like?', a: 'A plain title bar with three window dots and a rounded address field. It does not copy any real browser brand, so it suits any site.' },
    { q: 'Can I leave the address empty?', a: 'Yes. The address field is drawn empty when you type nothing.' },
    { q: 'Is my screenshot uploaded?', a: 'No. The frame is drawn on a canvas in this tab. Nothing leaves your device.' },
  ],
};
