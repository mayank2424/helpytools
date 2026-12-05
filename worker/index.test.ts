// @vitest-environment node
import { describe, it, expect } from 'vitest';
import worker, { countPath, recipeSteps, isBot, isPrefetch, type Env } from './index';
import { CSP, headersFile } from './headers';

type Call = { sql: string; args: unknown[] };
function fakeDb(calls: Call[], firstRow: unknown = { n: 3 }) {
  return {
    prepare(sql: string) {
      const st = {
        args: [] as unknown[],
        bind(...a: unknown[]) { st.args = a; return st; },
        async run() { calls.push({ sql, args: st.args }); return { success: true }; },
        async all() { calls.push({ sql, args: st.args }); return { results: [] }; },
        async first() { return firstRow; },
      };
      return st;
    },
  } as unknown as D1Database;
}

function env(calls: Call[] = [], extra: Partial<Env> = {}): Env {
  return {
    ASSETS: { fetch: async (req: Request) => {
      const p = new URL(req.url).pathname;
      if (p === '/missing') return new Response('nope', { status: 404, headers: { 'content-type': 'text/html' } });
      if (p.endsWith('.js')) return new Response('x', { headers: { 'content-type': 'text/javascript' } });
      return new Response('<html></html>', { headers: { 'content-type': 'text/html; charset=utf-8' } });
    } } as unknown as Fetcher,
    DB: fakeDb(calls),
    ...extra,
  };
}

function ctx() {
  const waits: Promise<unknown>[] = [];
  return { c: { waitUntil: (p: Promise<unknown>) => waits.push(p), passThroughOnException() {} } as unknown as ExecutionContext, done: () => Promise.all(waits) };
}

const UA = { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15' };

describe('helpers', () => {
  it('normalises page paths', () => {
    expect(countPath('/')).toBe('/');
    expect(countPath('/Merge-PDF')).toBe('/merge-pdf');
    expect(countPath('/merge-pdf.html')).toBe('/merge-pdf');
    expect(countPath('/index')).toBe('/');
    expect(countPath('/a%20b')).toBeNull();
    expect(countPath(`/${'a'.repeat(90)}`)).toBeNull();
  });
  it('validates recipe steps', () => {
    expect(recipeSteps(new URL('https://x/chain?steps=heic-to-jpg,resize-image'))).toBe('heic-to-jpg,resize-image');
    expect(recipeSteps(new URL('https://x/chain?steps=<script>'))).toBeNull();
    expect(recipeSteps(new URL('https://x/chain'))).toBeNull();
    expect(recipeSteps(new URL(`https://x/chain?steps=${Array(9).fill('a').join(',')}`))).toBeNull();
  });
  it('detects bots and prefetches', () => {
    expect(isBot(new Request('https://x/', { headers: UA }))).toBe(false);
    expect(isBot(new Request('https://x/', { headers: { 'user-agent': 'Googlebot/2.1' } }))).toBe(true);
    expect(isBot(new Request('https://x/'))).toBe(true);
    expect(isPrefetch(new Request('https://x/', { headers: { 'sec-purpose': 'prefetch' } }))).toBe(true);
  });
  it('CSP allows HelpyTools itself and the two analytics services, nothing else', () => {
    expect(CSP).toContain("connect-src 'self' blob: data:");
    expect(CSP).toContain("frame-ancestors 'none'");
    const allowed = ['static.cloudflareinsights.com', 'cloudflareinsights.com', 'www.googletagmanager.com', '*.googletagmanager.com', '*.google-analytics.com', '*.analytics.google.com'];
    const hosts = [...CSP.matchAll(/https?:\/\/([^\s;]+)/g)].map((m) => m[1]);
    expect(hosts.length).toBeGreaterThan(0);
    for (const h of hosts) expect(allowed, h).toContain(h);
    expect(CSP).not.toContain("'unsafe-eval'");
    expect(CSP).toMatch(/script-src [^;]*$|script-src [^;]*;/);
    expect(CSP.match(/script-src ([^;]*)/)![1]).not.toContain("'unsafe-inline'");
    expect(headersFile()).toContain('/engines/*');
  });
  it('lets other sites show share images, and only those', () => {
    const file = headersFile();
    const og = file.slice(file.indexOf('/og/*'));
    expect(og).toContain('Cross-Origin-Resource-Policy: cross-origin');
    expect(file.slice(0, file.indexOf('/og/*'))).not.toContain('Cross-Origin-Resource-Policy: cross-origin');
  });
});

describe('fetch', () => {
  it('serves pages with security headers and counts a human view', async () => {
    const calls: Call[] = []; const { c, done } = ctx();
    const res = await worker.fetch(new Request('https://helpytools.site/merge-pdf', { headers: UA }), env(calls), c);
    await done();
    expect(res.status).toBe(200);
    expect(res.headers.get('content-security-policy')).toBe(CSP);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('cache-control')).toContain('must-revalidate');
    expect(calls).toHaveLength(1);
    expect(calls[0].args.slice(1)).toEqual(['/merge-pdf', 'human']);
  });
  it('counts bots separately and skips prefetches and 404s', async () => {
    const calls: Call[] = []; const { c, done } = ctx();
    await worker.fetch(new Request('https://helpytools.site/', { headers: { 'user-agent': 'Googlebot' } }), env(calls), c);
    await worker.fetch(new Request('https://helpytools.site/a', { headers: { ...UA, 'sec-purpose': 'prefetch' } }), env(calls), c);
    await worker.fetch(new Request('https://helpytools.site/missing', { headers: UA }), env(calls), c);
    await worker.fetch(new Request('https://helpytools.site/app.js', { headers: UA }), env(calls), c);
    await done();
    expect(calls.map((x) => x.args.slice(1))).toEqual([['/', 'bot']]);
  });
  it('counts recipe visits', async () => {
    const calls: Call[] = []; const { c, done } = ctx();
    await worker.fetch(new Request('https://helpytools.site/chain?steps=trim-video,video-to-gif', { headers: UA }), env(calls), c);
    await done();
    expect(calls.map((x) => x.sql.split(' ')[2])).toEqual(['views', 'recipes']);
    expect(calls[1].args[1]).toBe('trim-video,video-to-gif');
  });
  it('still serves the page when the database fails', async () => {
    const { c, done } = ctx();
    const broken = { prepare() { throw new Error('down'); } } as unknown as D1Database;
    const res = await worker.fetch(new Request('https://helpytools.site/', { headers: UA }), env([], { DB: broken }), c);
    await done();
    expect(res.status).toBe(200);
  });
  it('refuses uploads and other methods', async () => {
    const { c } = ctx();
    for (const method of ['POST', 'PUT', 'DELETE', 'PATCH']) {
      const res = await worker.fetch(new Request('https://helpytools.site/merge-pdf', { method, body: 'x' }), env(), c);
      expect(res.status).toBe(405);
    }
    const get = await worker.fetch(new Request('https://helpytools.site/api/notify'), env(), c);
    expect(get.status).toBe(405);
  });
  it('redirects app links with ref and counts the click', async () => {
    const calls: Call[] = []; const { c, done } = ctx();
    const res = await worker.fetch(new Request('https://helpytools.site/go/soundlane', { headers: UA }), env(calls), c);
    await done();
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('https://soundlane.mayankbuilds.com/?ref=helpytools');
    expect(calls[0].args.slice(1)).toEqual(['soundlane']);
    expect((await worker.fetch(new Request('https://helpytools.site/go/evil'), env(), c)).status).toBe(404);
  });
  it('forwards diskdebt share links', async () => {
    const { c } = ctx();
    const res = await worker.fetch(new Request('https://helpytools.site/diskdebt/s?t=412&s=268&e=js188.xc96&v=1'), env(), c);
    expect(res.headers.get('location')).toBe('/diskdebt?t=412&s=268&e=js188.xc96&v=1');
  });
});

describe('notify', () => {
  const post = (body: unknown, headers: Record<string, string> = {}) => new Request('https://helpytools.site/api/notify', {
    method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body),
    headers: { origin: 'https://helpytools.site', 'content-type': 'application/json', ...headers },
  });
  it('stores a valid email in lower case', async () => {
    const calls: Call[] = []; const { c } = ctx();
    const res = await worker.fetch(post({ email: ' Dev@Example.com ', website: '', source: 'home' }), env(calls), c);
    expect(res.status).toBe(200);
    expect(calls[0].args.slice(0, 2)).toEqual(['dev@example.com', 'home']);
  });
  it('rejects bad input, other origins and fills of the honeypot', async () => {
    const calls: Call[] = []; const { c } = ctx();
    expect((await worker.fetch(post({ email: 'nope' }), env(calls), c)).status).toBe(400);
    expect((await worker.fetch(post('{bad'), env(calls), c)).status).toBe(400);
    expect((await worker.fetch(post({ email: 'a@b.co' }, { origin: 'https://evil.example' }), env(calls), c)).status).toBe(403);
    expect((await worker.fetch(post({ email: 'a@b.co' }, { 'content-type': 'text/plain' }), env(calls), c)).status).toBe(415);
    expect((await worker.fetch(post({ email: 'a@b.co', website: 'spam' }), env(calls), c)).status).toBe(200);
    expect((await worker.fetch(post({ email: 'a@b.co', pad: 'x'.repeat(3000) }), env(calls), c)).status).toBe(413);
    expect(calls).toHaveLength(0);
  });
  it('replaces an odd source with unknown', async () => {
    const calls: Call[] = []; const { c } = ctx();
    await worker.fetch(post({ email: 'a@b.co', source: '<x>' }), env(calls), c);
    expect(calls[0].args[1]).toBe('unknown');
  });
});

describe('stats', () => {
  it('is hidden without the right key', async () => {
    const { c } = ctx();
    expect((await worker.fetch(new Request('https://helpytools.site/stats?key=nope'), env([], { STATS_KEY: 'secret-key' }), c)).status).toBe(404);
    expect((await worker.fetch(new Request('https://helpytools.site/stats?key=x'), env(), c)).status).toBe(404);
  });
  it('shows totals with the key', async () => {
    const { c } = ctx();
    const res = await worker.fetch(new Request('https://helpytools.site/stats?key=secret-key'), env([], { STATS_KEY: 'secret-key' }), c);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('Launch list: 3 email addresses.');
  });
});

describe('split engine files', () => {
  it('streams the parts back as one file with the right type and length', async () => {
    const { resetPartsCache } = await import('./index');
    resetPartsCache();
    const parts = ['ab', 'cd', 'e'];
    const e = env();
    e.ASSETS = { fetch: async (req: Request) => {
      const p = new URL(req.url).pathname;
      if (p === '/_parts.json') return Response.json({ '/engines/ffmpeg/core.wasm': { size: 5, parts: 3, type: 'application/wasm' } });
      const m = p.match(/\.part(\d)$/);
      if (m) return new Response(parts[Number(m[1])]);
      return new Response('plain', { headers: { 'content-type': 'text/javascript' } });
    } } as unknown as Fetcher;
    const { c } = ctx();
    const res = await worker.fetch(new Request('https://helpytools.site/engines/ffmpeg/core.wasm'), e, c);
    expect(res.headers.get('content-type')).toBe('application/wasm');
    expect(res.headers.get('content-length')).toBe('5');
    expect(await res.text()).toBe('abcde');
    const other = await worker.fetch(new Request('https://helpytools.site/engines/other.js'), e, c);
    expect(await other.text()).toBe('plain');
    resetPartsCache();
  });
});

describe('diskdebt installer', () => {
  it('is served as plain text and counts curl as a person', async () => {
    const calls: Call[] = []; const { c, done } = ctx();
    const res = await worker.fetch(new Request('https://helpytools.site/diskdebt/install', { headers: { 'user-agent': 'curl/8.7.1' } }), env(calls), c);
    await done();
    expect(res.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(calls[0].args.slice(1)).toEqual(['/diskdebt/install', 'human']);
  });
});

describe('one address', () => {
  it('sends www to the bare domain and keeps the path and query', async () => {
    const { c } = ctx();
    const res = await worker.fetch(new Request('https://www.helpytools.site/for/designers?x=1', { headers: UA }), env(), c);
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('https://helpytools.site/for/designers?x=1');
  });
});

describe('live counter', () => {
  it('returns the real total of tool pages opened by people, cached briefly', async () => {
    const seen: { sql: string; args: unknown[] }[] = [];
    const db = { prepare(sql: string) { const st = { args: [] as unknown[], bind(...a: unknown[]) { st.args = a; return st; }, async first() { seen.push({ sql, args: st.args }); return { n: 4821 }; } }; return st; } };
    const { c } = ctx();
    const res = await worker.fetch(new Request('https://helpytools.site/api/count', { headers: UA }), env([], { DB: db as never }), c);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ opened: 4821 });
    expect(res.headers.get('cache-control')).toBe('public, max-age=60');
    expect(seen[0].sql).toContain("kind = 'human'");
    expect(seen[0].args).toContain('/');
    expect(seen[0].args).toContain('/pdf');
    expect(seen[0].args).not.toContain('/merge-pdf');
  });
  it('answers zero, never an invented number, when the database is missing or fails', async () => {
    const { c } = ctx();
    const none = await worker.fetch(new Request('https://helpytools.site/api/count', { headers: UA }), env([], { DB: undefined }), c);
    expect(await none.json()).toEqual({ opened: 0 });
    const broken = { prepare() { throw new Error('down'); } };
    const res = await worker.fetch(new Request('https://helpytools.site/api/count', { headers: UA }), env([], { DB: broken as never }), c);
    expect(await res.json()).toEqual({ opened: 0 });
  });
});

