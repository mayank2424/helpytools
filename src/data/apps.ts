/** Mayank's apps, as listed on mayankbuilds.com (src/data.ts, read 2 Dec 2026). Links go through /go/<id> to be counted. */
export interface App { id: 'soundlane' | 'unwrap' | 'copse' | 'tidzy'; name: string; what: string; price: string; href: string }

export const APPS: App[] = [
  { id: 'soundlane', name: 'Soundlane', what: 'Every Mac app on its own audio output', price: '$5.99 once', href: 'https://soundlane.mayankbuilds.com' },
  { id: 'unwrap', name: 'Unwrap', what: 'Clean paste from AI agents, for Mac', price: '$1.99 once', href: 'https://unwrap.mayankbuilds.com' },
  { id: 'copse', name: 'Copse', what: 'Clipboard manager for Mac', price: '$2.99 once', href: 'https://copse.mayankbuilds.com' },
  { id: 'tidzy', name: 'Tidzy', what: 'File search and cleanup for Mac', price: 'Free download', href: 'https://gettidzy.app' },
];

export const appById = (id: string) => APPS.find((a) => a.id === id);

export const SOUNDLANE_TESTS = [
  { name: 'Speaker test', href: 'https://soundlane.mayankbuilds.com/tools/speaker-test' },
  { name: 'Microphone test', href: 'https://soundlane.mayankbuilds.com/tools/microphone-test' },
  { name: 'Lip-sync test', href: 'https://soundlane.mayankbuilds.com/tools/audio-delay-test' },
];

export const LINKS = {
  x: 'https://x.com/mayank0324',
  github: 'https://github.com/mayank2424/helpytools',
  site: 'https://mayankbuilds.com',
};
