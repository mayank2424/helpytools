export type CategoryId = 'pdf' | 'image' | 'video' | 'audio' | 'text' | 'ai' | 'dev' | 'security' | 'social' | 'everyday' | 'mac' | 'receipts';

export interface Category {
  id: CategoryId;
  name: string;
  /** Short label for keycaps and breadcrumbs. */
  short: string;
  /** Label in the header navigation. */
  nav: string;
  blurb: string;
}

export const CATEGORIES: Category[] = [
  { id: 'pdf', name: 'PDF', nav: 'PDF', short: 'PDF', blurb: 'Merge, split, sign, compress and convert PDFs without sending them anywhere.' },
  { id: 'image', name: 'Images', nav: 'Images', short: 'IMG', blurb: 'Compress, convert, resize and clean up photos and graphics, in bulk.' },
  { id: 'video', name: 'Video', nav: 'Video', short: 'VID', blurb: 'Convert, trim, compress and record video using your browser’s own encoders.' },
  { id: 'audio', name: 'Audio', nav: 'Audio', short: 'AUD', blurb: 'Convert, cut and record audio, plus tuners, tones and tests.' },
  { id: 'text', name: 'Text and documents', nav: 'Text', short: 'TXT', blurb: 'Count, clean, compare and convert text, Markdown, CSV, Excel and Word files.' },
  { id: 'ai', name: 'AI and agents', nav: 'AI', short: 'AI', blurb: 'Count tokens, pack context, write prompts, check agent files and price model runs, all on your device.' },
  { id: 'dev', name: 'Developer', nav: 'Dev', short: 'DEV', blurb: 'Formatters, encoders, generators and checkers for everyday code work.' },
  { id: 'security', name: 'Privacy and security', nav: 'Security', short: 'SEC', blurb: 'Encrypt text and files, make strong passwords and 2FA codes, and check what a file gives away.' },
  { id: 'social', name: 'Social media', nav: 'Social', short: 'SOC', blurb: 'Right sizes, safe lengths and clean formatting for posts, threads and profiles.' },
  { id: 'everyday', name: 'Everyday', nav: 'Everyday', short: 'DAY', blurb: 'Converters, calculators, timers and small makers for daily jobs.' },
  { id: 'mac', name: 'Mac', nav: 'Mac', short: 'MAC', blurb: 'Disk space, Xcode and Docker, launchd, plists and Mac audio troubleshooting.' },
  { id: 'receipts', name: 'Receipts', nav: 'Receipts', short: 'RCT', blurb: 'Turn your own numbers into a statement worth posting.' },
];

export const categoryById = (id: CategoryId): Category => {
  const c = CATEGORIES.find((x) => x.id === id);
  if (!c) throw new Error(`Unknown category ${id}`);
  return c;
};
