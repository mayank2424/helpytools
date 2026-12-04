import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST = join(__dirname, '../../dist');
const read = (p: string) => readFileSync(join(DIST, p), 'utf8');
const tools: { s: string; n: string; c: string; d: string }[] = JSON.parse(read('tools.json'));
const pages = readdirSync(DIST).filter((f) => f.endsWith('.html'));

/** Visible text and human-facing attributes of an HTML page (scripts and styles removed). */
function visibleText(html: string): string {
  const attrs = [...html.matchAll(/\s(?:alt|title|aria-label|placeholder|content)="([^"]*)"/g)].map((m) => m[1]);
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const body = html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ');
  return [body, ...attrs, ...ld].join('\n');
}

/** Static import graph from a module entry: the JS a page must download before it runs. */
function initialJs(entry: string, seen = new Set<string>()): Set<string> {
  if (seen.has(entry) || !existsSync(join(DIST, entry))) return seen;
  seen.add(entry);
  const src = read(entry);
  const dir = entry.slice(0, entry.lastIndexOf('/') + 1);
  for (const m of src.matchAll(/(?:^|[;}\s])(?:import|export)\s*(?:[\w*{}\s,$]+from\s*)?["'](\.{1,2}\/[^"']+\.js)["']/g)) {
    const rel = m[1];
    const abs = new URL(rel, `https://x/${dir}`).pathname.slice(1);
    initialJs(abs, seen);
  }
  return seen;
}

/**
 * Inline scripts in a page: script elements with code inside and no src (data blocks such as JSON-LD do not count).
 * A small tag scanner, because a full DOM parser runs out of memory across this many pages. It reads whole tags,
 * quoted attributes included, so the word "script" inside an attribute or a data block is not mistaken for an element.
 */
function inlineScripts(html: string): string[] {
  const out: string[] = [];
  const lower = html.toLowerCase();
  const TAG = /<!--[\s\S]*?-->|<\/?([a-zA-Z][^\s>\/]*)((?:\s+[^\s"'=<>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'<>]+))?)*)\s*\/?>/g;
  let m: RegExpExecArray | null;
  while ((m = TAG.exec(html))) {
    const name = (m[1] || '').toLowerCase();
    if (!name || m[0].startsWith('</')) continue;
    if (name !== 'script' && name !== 'style' && name !== 'textarea' && name !== 'title') continue;
    // These elements hold raw text: skip to their end tag without reading what is inside as markup.
    const close = lower.indexOf(`</${name}`, TAG.lastIndex);
    const body = html.slice(TAG.lastIndex, close < 0 ? html.length : close);
    if (name === 'script' && !/\ssrc\s*=/.test(m[2]) && !/type\s*=\s*["']?application\/(ld\+)?json/.test(m[2]) && body.trim()) out.push(body.trim().slice(0, 60));
    if (close >= 0) TAG.lastIndex = close;
  }
  return out;
}

describe('built site', () => {
  it('has a page, an OG image and a sitemap entry for every tool', () => {
    expect(tools.length).toBeGreaterThan(150);
    const sitemap = read('sitemap.xml');
    for (const t of tools) {
      expect(existsSync(join(DIST, `${t.s}.html`)), t.s).toBe(true);
      expect(existsSync(join(DIST, 'og', `${t.s}.png`)), `og ${t.s}`).toBe(true);
      expect(sitemap).toContain(`<loc>https://helpytools.site/${t.s}</loc>`);
      const html = read(`${t.s}.html`);
      expect(html).toContain(`<link rel="canonical" href="https://helpytools.site/${t.s}"`);
      expect(html).toContain(`https://helpytools.site/og/${t.s}.png`);
    }
  });

  it('every page has one h1, a title and a description', () => {
    for (const p of pages) {
      const html = read(p);
      expect((html.match(/<h1[\s>]/g) || []).length, p).toBe(1);
      expect(html, p).toMatch(/<title>[^<]{3,}<\/title>/);
      expect(html, p).toMatch(/<meta name="description" content="[^"]{20,}"/);
    }
  });

  it('copy has no en or em dashes and never names the unannounced app', () => {
    const offenders: string[] = [];
    for (const p of pages) {
      const text = visibleText(read(p));
      if (/[–—]/.test(text)) offenders.push(`${p}: ${text.match(/.{0,40}[–—].{0,40}/)?.[0]}`);
    }
    expect(offenders).toEqual([]);
    for (const f of [...pages, 'tools.json', 'llms.txt', 'sitemap.xml', ...readdirSync(join(DIST, '_astro')).filter((f) => f.endsWith('.js'))].map((f) => (f.endsWith('.js') ? `_astro/${f}` : f))) {
      expect(read(f).toLowerCase().includes('respace'), f).toBe(false);
    }
  });

  it('pages load no third-party styles or fonts, and no third-party script except Cloudflare Web Analytics', () => {
    for (const p of pages) {
      const html = read(p);
      // Google Analytics is never in the HTML: public/analytics.js adds it only after a visitor agrees.
      const external = (html.match(/<script[^>]+src="https?:\/\/[^"]+"/g) || []).filter((t) => !t.includes('src="https://static.cloudflareinsights.com/beacon.min.js"'));
      expect(external, p).toEqual([]);
      expect(html, p).not.toContain('googletagmanager');
      expect(html.match(/<link[^>]+href="https?:\/\/(?!helpytools\.site)[^"]+"[^>]*rel="(?:stylesheet|preload|modulepreload)"/g), p).toBeNull();
      expect(html.match(/<link[^>]+rel="(?:stylesheet|preload|modulepreload)"[^>]+href="https?:\/\/(?!helpytools\.site)/g), p).toBeNull();
    }
  });

  // Sizes are what travels over the network (gzipped). Card art is inline SVG, so raw HTML is larger but compresses well.
  it('keeps each page light: HTML under 50 KB and first-load JS under 90 KB, both gzipped', () => {
    const report: string[] = [];
    for (const p of pages) {
      const html = read(p);
      expect(gzipSync(Buffer.from(html)).length, p).toBeLessThan(50_000);
      const entries = [...html.matchAll(/<script type="module" src="\/(_astro\/[^"]+\.js)"/g)].map((m) => m[1]);
      const files = new Set<string>();
      for (const e of entries) initialJs(e, files);
      const gz = [...files].reduce((n, f) => n + gzipSync(readFileSync(join(DIST, f))).length, 0);
      if (gz > 90_000) report.push(`${p}: ${Math.round(gz / 1000)} KB (${[...files].join(', ')})`);
    }
    expect(report).toEqual([]);
  });

  it('has no inline scripts, because the content security policy blocks them', () => {
    for (const p of pages) expect(inlineScripts(read(p)), p).toEqual([]);
    // The scanner itself: it must see a real inline script, and not be fooled by the word inside text or attributes.
    expect(inlineScripts('<p title="a <script> b">x</p><script type="application/ld+json">{"t":"<script>"}</script><script src="/a.js"></script>')).toEqual([]);
    expect(inlineScripts('<div><script>alert(1)</script></div>')).toEqual(['alert(1)']);
    expect(inlineScripts("<script type='module'>import x from 'y'</script>")).toEqual(["import x from 'y'"]);
  });

  it('ships the edge files', () => {
    for (const f of ['_headers', 'robots.txt', 'llms.txt', 'sitemap.xml', 'sw.js', 'manifest.webmanifest', 'favicon.svg', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'og/default.png', '404.html']) {
      expect(existsSync(join(DIST, f)), f).toBe(true);
    }
    expect(read('_headers')).toContain('Content-Security-Policy');
    expect(read('llms.txt')).toContain('](https://helpytools.site/merge-pdf)');
  });

  it('no static file is over the 25 MiB Workers asset limit', () => {
    const big: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(join(DIST, dir))) {
        const p = join(dir, f);
        const st = statSync(join(DIST, p));
        if (st.isDirectory()) walk(p);
        else if (st.size > 25 * 1024 * 1024) big.push(`${p} ${(st.size / 1048576).toFixed(1)} MiB`);
      }
    };
    walk('.');
    expect(big).toEqual([]);
  });
});
