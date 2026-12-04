/** Mayank's apps, as listed on mayankbuilds.com (src/data.ts, read 2 Dec 2026). Links go through /go/<id> to be counted. */
export interface App {
  id: 'soundlane' | 'unwrap' | 'copse' | 'tidzy' | 'rssrescue';
  name: string; what: string; price: string; href: string;
  /** Shown on the home page cards, as on mayankbuilds.com (read 5 Dec 2026). */
  date: string; meta: string; tint: string;
}

export const APPS: App[] = [
  { id: 'soundlane', name: 'Soundlane', what: 'Every Mac app on its own audio output', price: '$5.99 once', href: 'https://soundlane.mayankbuilds.com', date: 'Nov 2026', meta: 'macOS · Call Mode · $5.99 once', tint: '#3B6FE0' },
  { id: 'unwrap', name: 'Unwrap', what: 'Clean paste from AI agents, for Mac', price: '$1.99 once', href: 'https://unwrap.mayankbuilds.com', date: 'Nov 2026', meta: 'macOS · markdown restored · $1.99 once', tint: '#7C5CE6' },
  { id: 'tidzy', name: 'Tidzy', what: 'File search and cleanup for Mac', price: 'Free download', href: 'https://gettidzy.app', date: 'Oct 2026', meta: 'macOS · free download · Shelves and Timeline', tint: '#2E9E6B' },
  { id: 'copse', name: 'Copse', what: 'Clipboard manager for Mac', price: '$2.99 once', href: 'https://copse.mayankbuilds.com', date: 'Sep 2026', meta: 'macOS · notch shelf · $2.99 once', tint: '#C2853A' },
  { id: 'rssrescue', name: 'RSS Rescue', what: 'Rescue your Reddit RSS feeds', price: 'Free, on the web', href: 'https://rssrescue.mayankbuilds.com', date: 'Oct 2026', meta: 'Free · on the web', tint: '#E0652B' },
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

/** Every link that leaves the site carries ?ref=helpytools, so the place it lands can see where the visit came from. */
export const REF = 'helpytools';
export function withRef(href: string): string {
  try {
    const url = new URL(href);
    if (!/^https?:$/.test(url.protocol) || /(^|\.)helpytools\.site$/.test(url.hostname)) return href;
    if (!url.searchParams.has('ref')) url.searchParams.set('ref', REF);
    return url.toString();
  } catch { return href; }
}

