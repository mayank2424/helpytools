/*
 * HelpyTools service worker. Makes tools work offline after the first visit.
 * Pages: network first, cached copy when offline. Build assets and fonts: cache first (their names change with
 * their content). Engines: cache first in their own cache, so a big engine downloads once.
 * It never touches requests to other sites, the API, redirects or stats.
 */
const VERSION = 'v1';
const PAGES = `helpytools-pages-${VERSION}`;
const STATIC = `helpytools-static-${VERSION}`;
const ENGINES = 'helpytools-engines';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(PAGES).then((c) => c.addAll(['/', '/tools.json']).catch(() => undefined)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = new Set([PAGES, STATIC, ENGINES]);
    for (const key of await caches.keys()) if (key.startsWith('helpytools-') && !keep.has(key)) await caches.delete(key);
    await self.clients.claim();
  })());
});

const cacheable = (res) => res && res.ok && res.status === 200 && res.type === 'basic';

async function cacheFirst(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (cacheable(res)) cache.put(req, res.clone()).catch(() => undefined);
  return res;
}

async function networkFirst(req) {
  const cache = await caches.open(PAGES);
  try {
    const res = await fetch(req);
    if (cacheable(res)) cache.put(req, res.clone()).catch(() => undefined);
    return res;
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === 'navigate') {
      const home = await cache.match('/');
      if (home) return home;
    }
    throw err;
  }
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(PAGES);
  const hit = await cache.match(req);
  const fresh = fetch(req).then((res) => { if (cacheable(res)) cache.put(req, res.clone()).catch(() => undefined); return res; }).catch(() => hit);
  return hit || fresh;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const p = url.pathname;
  if (p.startsWith('/api/') || p.startsWith('/go/') || p === '/stats' || p === '/sw.js') return;
  if (req.headers.has('range')) return;

  if (p.startsWith('/engines/')) { event.respondWith(cacheFirst(req, ENGINES)); return; }
  if (p.startsWith('/_astro/') || p.startsWith('/fonts/')) { event.respondWith(cacheFirst(req, STATIC)); return; }
  if (p === '/tools.json') { event.respondWith(staleWhileRevalidate(req)); return; }
  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) { event.respondWith(networkFirst(req)); return; }
});
