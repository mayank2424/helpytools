/**
 * Extract and check the meta tags that control link previews. Parsing uses DOMParser, which never runs
 * scripts or loads anything; the parsed document is only read, never attached to the page.
 */

export interface Tags {
  title: string; description: string; canonical: string; lang: string; viewport: string; robots: string; themeColor: string; favicon: string;
  ogTitle: string; ogDescription: string; ogImage: string; ogImageAlt: string; ogUrl: string; ogSiteName: string; ogType: string;
  twCard: string; twTitle: string; twDescription: string; twImage: string; twSite: string;
}

export function looksLikeBareUrl(s: string): boolean {
  return /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(s.trim()) && !s.includes('<');
}

export function extract(html: string): Tags {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const meta = (attr: 'name' | 'property', key: string) => {
    for (const m of Array.from(doc.querySelectorAll('meta'))) {
      const k = (m.getAttribute(attr) || (attr === 'property' ? m.getAttribute('name') : m.getAttribute('property')) || '').trim().toLowerCase();
      if (k === key) return (m.getAttribute('content') || '').trim();
    }
    return '';
  };
  const link = (rel: string) => {
    for (const l of Array.from(doc.querySelectorAll('link[rel]'))) {
      if ((l.getAttribute('rel') || '').toLowerCase().split(/\s+/).includes(rel)) return (l.getAttribute('href') || '').trim();
    }
    return '';
  };
  return {
    title: (doc.querySelector('title')?.textContent || '').replace(/\s+/g, ' ').trim(),
    description: meta('name', 'description'),
    canonical: link('canonical'),
    lang: (doc.documentElement.getAttribute('lang') || '').trim(),
    viewport: meta('name', 'viewport'),
    robots: meta('name', 'robots'),
    themeColor: meta('name', 'theme-color'),
    favicon: link('icon'),
    ogTitle: meta('property', 'og:title'),
    ogDescription: meta('property', 'og:description'),
    ogImage: meta('property', 'og:image') || meta('property', 'og:image:url') || meta('property', 'og:image:secure_url'),
    ogImageAlt: meta('property', 'og:image:alt'),
    ogUrl: meta('property', 'og:url'),
    ogSiteName: meta('property', 'og:site_name'),
    ogType: meta('property', 'og:type'),
    twCard: meta('name', 'twitter:card'),
    twTitle: meta('name', 'twitter:title'),
    twDescription: meta('name', 'twitter:description'),
    twImage: meta('name', 'twitter:image') || meta('name', 'twitter:image:src'),
    twSite: meta('name', 'twitter:site'),
  };
}

export const hasAnyTag = (html: string) => /<\s*(meta|title|link|head|html)\b/i.test(html);

/** Domain to show in previews, from og:url or the canonical link. */
export function domainOf(t: Tags): string {
  for (const u of [t.ogUrl, t.canonical]) {
    try { if (u) return new URL(u).hostname.replace(/^www\./, ''); } catch { /* not absolute */ }
  }
  return '';
}

/** Google style breadcrumb: example.com > blog > post. */
export function breadcrumb(t: Tags): string {
  for (const u of [t.canonical, t.ogUrl]) {
    try {
      if (!u) continue;
      const url = new URL(u);
      const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
      return [url.hostname.replace(/^www\./, ''), ...parts].join(' › ');
    } catch { /* keep looking */ }
  }
  return '';
}

/** Cut to n characters at a word boundary with an ellipsis, like search results do. */
export function truncate(s: string, n: number): string {
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  const sp = cut.lastIndexOf(' ');
  return `${(sp > n * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,.;:]+$/, '')}...`;
}

export interface Resolved { title: string; description: string; image: string; site: string; domain: string; card: string }

export function resolve(t: Tags) {
  const domain = domainOf(t);
  return {
    x: { title: t.twTitle || t.ogTitle || t.title, description: t.twDescription || t.ogDescription || t.description, image: t.twImage || t.ogImage, site: t.twSite, domain, card: t.twCard || 'summary' },
    og: { title: t.ogTitle || t.title, description: t.ogDescription || t.description, image: t.ogImage || t.twImage, site: t.ogSiteName || domain, domain, card: '' },
    google: { title: t.title || t.ogTitle, description: t.description || t.ogDescription, image: '', site: t.ogSiteName, domain, card: '' },
  };
}

export type Level = 'missing' | 'warn' | 'ok' | 'info';
export interface Check { tag: string; level: Level; note: string; value: string }

const isAbsolute = (u: string) => /^https?:\/\//i.test(u);

export function checks(t: Tags): Check[] {
  const out: Check[] = [];
  const add = (tag: string, level: Level, note: string, value = '') => out.push({ tag, level, note, value });
  if (!t.title) add('<title>', 'missing', 'Search engines and browser tabs use it. Add a <title>.');
  else if (t.title.length > 60) add('<title>', 'warn', `${t.title.length} characters. Titles over about 60 characters are often cut off in Google results.`, t.title);
  else add('<title>', 'ok', `${t.title.length} characters.`, t.title);
  if (!t.description) add('meta description', 'missing', 'Search results fall back to text from the page. Add <meta name="description">.');
  else if (t.description.length > 160) add('meta description', 'warn', `${t.description.length} characters. Over about 160 characters is usually cut off in search results.`, t.description);
  else if (t.description.length < 50) add('meta description', 'warn', `${t.description.length} characters. That is short, search engines may write their own.`, t.description);
  else add('meta description', 'ok', `${t.description.length} characters.`, t.description);
  for (const [tag, v, why] of [
    ['og:title', t.ogTitle, 'LinkedIn, Slack, Facebook and others read it. They fall back to <title>.'],
    ['og:description', t.ogDescription, 'Used under the title in most link previews.'],
    ['og:url', t.ogUrl, 'The canonical address for the shared link.'],
  ] as const) {
    if (!v) add(tag, 'missing', why); else add(tag, 'ok', '', v);
  }
  if (!t.ogImage) add('og:image', 'missing', 'Without an image most platforms show a small or plain preview. 1200 by 630 px works for most.');
  else if (!isAbsolute(t.ogImage)) add('og:image', 'warn', 'Use a full https:// address. Many crawlers do not resolve relative image paths.', t.ogImage);
  else add('og:image', 'ok', '', t.ogImage);
  if (t.ogImage && !t.ogImageAlt) add('og:image:alt', 'info', 'Describes the image for screen reader users on platforms that support it.');
  if (!t.twCard) add('twitter:card', 'missing', 'X may show a plain link without a card. Use summary_large_image for a big image.');
  else if (!['summary', 'summary_large_image', 'app', 'player'].includes(t.twCard)) add('twitter:card', 'warn', 'Not a known card type. Use summary or summary_large_image.', t.twCard);
  else add('twitter:card', 'ok', '', t.twCard);
  if (!t.canonical) add('canonical link', 'info', 'Tells search engines the preferred address of this page.');
  else add('canonical link', isAbsolute(t.canonical) ? 'ok' : 'warn', isAbsolute(t.canonical) ? '' : 'Use a full https:// address.', t.canonical);
  if (!t.viewport) add('viewport', 'info', 'Needed for the page to fit phone screens.');
  if (!t.lang) add('html lang', 'info', 'Helps screen readers and search engines know the language.');
  return out;
}

/** Only images the user supplied inline are shown, so the page never fetches anything. */
export const canShowImage = (u: string) => /^data:image\/(png|jpe?g|gif|webp|avif|svg\+xml)[;,]/i.test(u);
