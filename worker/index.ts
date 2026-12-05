/**
 * HelpyTools edge Worker. It only serves files, plus four small jobs:
 * security headers, daily page counters (no identifiers), /go/<app> redirects, and the launch email list.
 * Every method other than GET and HEAD is refused, except POST /api/notify.
 */
import { SECURITY_HEADERS, cacheControl } from './headers';
import { APPS } from '../src/data/apps';
import { CATEGORIES } from '../src/tools/categories';

export interface Env {
  ASSETS: Fetcher;
  DB?: D1Database;
  STATS_KEY?: string;
}

const BOT_UA = /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|headless|lighthouse|pagespeed|python|curl|wget|httpclient|go-http|node-fetch|undici|axios|okhttp|java\/|monitor|uptime|scan|fetch/i;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

export const day = (d = new Date()) => d.toISOString().slice(0, 10);

/**
 * Files over the 25 MiB asset limit (ffmpeg core, AI models) are split at build time into `<file>.part<N>` pieces
 * listed in /_parts.json (scripts/postbuild.mjs). The Worker streams the pieces back as one file.
 */
export interface PartInfo { size: number; parts: number; type: string }
let partsCache: Promise<Record<string, PartInfo>> | null = null;
export function resetPartsCache() { partsCache = null; }
function partsManifest(env: Env, origin: string): Promise<Record<string, PartInfo>> {
  if (!partsCache) {
    partsCache = env.ASSETS.fetch(new Request(`${origin}/_parts.json`))
      .then((r) => (r.ok ? r.json<Record<string, PartInfo>>() : {}))
      .catch(() => ({}));
  }
  return partsCache;
}

export async function joinedPart(req: Request, env: Env, url: URL): Promise<Response | null> {
  const info = (await partsManifest(env, url.origin))[url.pathname];
  if (!info) return null;
  const headers = { 'Content-Type': info.type, 'Content-Length': String(info.size), ...SECURITY_HEADERS, 'Cache-Control': cacheControl(url.pathname, false) };
  if (req.method === 'HEAD') return new Response(null, { headers });
  const { readable, writable } = new TransformStream();
  (async () => {
    try {
      for (let i = 0; i < info.parts; i++) {
        const r = await env.ASSETS.fetch(new Request(`${url.origin}${url.pathname}.part${i}`));
        if (!r.ok || !r.body) throw new Error(`missing part ${i}`);
        await r.body.pipeTo(writable, { preventClose: true });
      }
      await writable.close();
    } catch (e) { await writable.abort(e); }
  })();
  return new Response(readable, { headers });
}

export function isBot(req: Request): boolean {
  const ua = req.headers.get('user-agent') || '';
  return !ua || BOT_UA.test(ua);
}

/** Prefetches (Astro hover prefetch, browser speculation) are not visits. */
export function isPrefetch(req: Request): boolean {
  const p = `${req.headers.get('sec-purpose') || ''} ${req.headers.get('purpose') || ''} ${req.headers.get('x-moz') || ''}`;
  return /prefetch|prerender/i.test(p);
}

/** Normalised page path for counting, or null when it should not be counted. */
export function countPath(pathname: string): string | null {
  let p = pathname.toLowerCase().replace(/\.html$/, '').replace(/\/+$/, '') || '/';
  if (p.length > 80) return null;
  if (p !== '/' && !/^\/[a-z0-9/-]+$/.test(p)) return null;
  if (p === '/index') p = '/';
  return p;
}

/** Recipe steps from /chain?steps=a,b,c, validated as slugs. */
export function recipeSteps(url: URL): string | null {
  const raw = url.searchParams.get('steps');
  if (!raw) return null;
  const steps = raw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (!steps.length || steps.length > 8 || !steps.every((s) => SLUG.test(s) && s.length <= 40)) return null;
  return steps.join(',');
}

function withHeaders(res: Response, path: string): Response {
  const out = new Response(res.body, res);
  const type = out.headers.get('content-type') || '';
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) out.headers.set(k, v);
  out.headers.set('Cache-Control', cacheControl(path, type.includes('text/html')));
  return out;
}

const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SECURITY_HEADERS, ...extra } });

const text = (status: number, body: string, extra: Record<string, string> = {}) =>
  new Response(body, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...SECURITY_HEADERS, ...extra } });

async function bump(db: D1Database | undefined, sql: string, ...args: unknown[]): Promise<void> {
  if (!db) return;
  try { await db.prepare(sql).bind(...args).run(); } catch { /* counting must never break a page */ }
}

async function handleNotify(req: Request, env: Env, url: URL): Promise<Response> {
  const origin = req.headers.get('origin');
  if (!origin || origin !== url.origin) return json(403, { ok: false, error: 'Wrong origin.' });
  if (!(req.headers.get('content-type') || '').includes('application/json')) return json(415, { ok: false, error: 'Send JSON.' });
  const len = Number(req.headers.get('content-length') || '0');
  if (len > 2048) return json(413, { ok: false, error: 'Too large.' });
  let body: { email?: unknown; website?: unknown; source?: unknown };
  try {
    const raw = await req.text();
    if (raw.length > 2048) return json(413, { ok: false, error: 'Too large.' });
    body = JSON.parse(raw);
  } catch { return json(400, { ok: false, error: 'That was not valid JSON.' }); }
  // Honeypot: bots fill every field. Pretend it worked and store nothing.
  if (typeof body.website === 'string' && body.website.trim()) return json(200, { ok: true });
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (email.length > 254 || !EMAIL.test(email)) return json(400, { ok: false, error: 'That email address does not look right.' });
  const source = typeof body.source === 'string' && /^[a-z0-9-]{1,40}$/.test(body.source) ? body.source : 'unknown';
  if (!env.DB) return json(503, { ok: false, error: 'Not available right now.' });
  try {
    await env.DB.prepare('INSERT OR IGNORE INTO notify (email, source, created_at) VALUES (?, ?, ?)').bind(email, source, new Date().toISOString()).run();
  } catch { return json(503, { ok: false, error: 'Not available right now.' }); }
  return json(200, { ok: true });
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Pages that are not a tool. Everything else that is counted in `views` is a tool page. */
export const NOT_TOOLS = ['/', '/pinned', '/privacy', '/chain', '/search', '/open', '/for', '/404', ...CATEGORIES.map((c) => `/${c.id}`)];

/**
 * The real number of tool pages opened by people since launch, for the counter on the home page. It is the sum of
 * the same daily totals the site already keeps (no identifiers), with bots left out. Cached for a minute.
 */
async function handleCount(env: Env): Promise<Response> {
  if (!env.DB) return json(200, { opened: 0 });
  try {
    const marks = NOT_TOOLS.map(() => '?').join(', ');
    const row = await env.DB.prepare(`SELECT COALESCE(SUM(n), 0) AS n FROM views WHERE kind = 'human' AND path NOT IN (${marks}) AND path NOT LIKE '/for/%' AND path NOT LIKE '/diskdebt/%'`).bind(...NOT_TOOLS).first<{ n: number }>();
    return json(200, { opened: Number(row?.n) || 0 }, { 'Cache-Control': 'public, max-age=60' });
  } catch {
    return json(200, { opened: 0 });
  }
}

async function handleStats(env: Env, url: URL): Promise<Response> {
  const key = url.searchParams.get('key') || '';
  if (!env.STATS_KEY || !env.DB || !safeEqual(key, env.STATS_KEY)) return text(404, 'Not found');
  const since = day(new Date(Date.now() - 29 * 86400_000));
  const q = async <T>(sql: string) => (await env.DB!.prepare(sql).bind(since).all<T>()).results || [];
  const [pages, byDay, apps, recipes] = await Promise.all([
    q<{ path: string; human: number; bot: number }>("SELECT path, SUM(CASE WHEN kind='human' THEN n ELSE 0 END) AS human, SUM(CASE WHEN kind='bot' THEN n ELSE 0 END) AS bot FROM views WHERE day >= ? GROUP BY path ORDER BY human DESC LIMIT 200"),
    q<{ day: string; human: number; bot: number }>("SELECT day, SUM(CASE WHEN kind='human' THEN n ELSE 0 END) AS human, SUM(CASE WHEN kind='bot' THEN n ELSE 0 END) AS bot FROM views WHERE day >= ? GROUP BY day ORDER BY day DESC"),
    q<{ app: string; n: number }>('SELECT app, SUM(n) AS n FROM clicks WHERE day >= ? GROUP BY app ORDER BY n DESC'),
    q<{ steps: string; n: number }>('SELECT steps, SUM(n) AS n FROM recipes WHERE day >= ? GROUP BY steps ORDER BY n DESC LIMIT 50'),
  ]);
  const emails = (await env.DB.prepare('SELECT COUNT(*) AS n FROM notify').first<{ n: number }>())?.n ?? 0;
  const table = (head: string[], rows: (string | number)[][]) =>
    `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(String(c))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const html = `<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>HelpyTools stats</title>
<style>body{font:14px/1.5 ui-monospace,Menlo,monospace;background:#F3EFE6;color:#1B1A17;margin:24px;max-width:960px}table{border-collapse:collapse;margin:8px 0 28px;width:100%}td,th{border-bottom:1px solid #D8D1C2;padding:4px 8px;text-align:left}h2{font-size:15px;margin-top:24px}</style>
<h1>HelpyTools, last 30 days</h1><p>Launch list: ${emails} email addresses.</p>
<h2>By day</h2>${table(['Day', 'People', 'Bots'], byDay.map((r) => [r.day, r.human, r.bot]))}
<h2>App clicks</h2>${table(['App', 'Clicks'], apps.map((r) => [r.app, r.n]))}
<h2>Pages</h2>${table(['Path', 'People', 'Bots'], pages.map((r) => [r.path, r.human, r.bot]))}
<h2>Recipes</h2>${table(['Steps', 'Visits'], recipes.map((r) => [r.steps, r.n]))}`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', ...SECURITY_HEADERS } });
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;

    // One address for the site: www goes to the bare domain, so search engines and share previews agree.
    if (url.hostname.startsWith('www.')) {
      url.hostname = url.hostname.slice(4);
      return Response.redirect(url.toString(), 301);
    }

    if (path === '/api/notify') {
      if (req.method !== 'POST') return text(405, 'Method not allowed', { Allow: 'POST' });
      return handleNotify(req, env, url);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return text(405, 'Method not allowed', { Allow: 'GET, HEAD' });

    if (path === '/stats') return handleStats(env, url);
    if (path === '/api/count') return handleCount(env);

    const go = path.match(/^\/go\/([a-z0-9-]+)\/?$/);
    if (go) {
      const app = APPS.find((a) => a.id === go[1]);
      if (!app) return text(404, 'Not found');
      const target = new URL(app.href);
      target.searchParams.set('ref', 'helpytools');
      if (!isBot(req)) ctx.waitUntil(bump(env.DB, 'INSERT INTO clicks (day, app, n) VALUES (?, ?, 1) ON CONFLICT(day, app) DO UPDATE SET n = n + 1', day(), app.id));
      return new Response(null, { status: 302, headers: { Location: target.toString(), 'Cache-Control': 'no-store', ...SECURITY_HEADERS } });
    }

    // Share links printed by the diskdebt CLI: helpytools.site/diskdebt/s?t=..&s=..&e=..&v=1
    if (path === '/diskdebt/s' || path === '/diskdebt/s/') {
      return new Response(null, { status: 302, headers: { Location: `/diskdebt${url.search}`, 'Cache-Control': 'no-store', ...SECURITY_HEADERS } });
    }

    // The curl installer for the diskdebt CLI: plain text so `curl | sh` and browsers both read it.
    if (path === '/diskdebt/install') {
      const res = await env.ASSETS.fetch(new Request(`${url.origin}/diskdebt/install`, { method: req.method }));
      if (!res.ok) return text(404, 'Not found');
      if (req.method === 'GET') ctx.waitUntil(bump(env.DB, 'INSERT INTO views (day, path, kind, n) VALUES (?, ?, ?, 1) ON CONFLICT(day, path, kind) DO UPDATE SET n = n + 1', day(), '/diskdebt/install', isBot(req) && !/curl|wget/i.test(req.headers.get('user-agent') || '') ? 'bot' : 'human'));
      return new Response(res.body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300', ...SECURITY_HEADERS } });
    }

    if (path.startsWith('/engines/')) {
      const joined = await joinedPart(req, env, url);
      if (joined) return joined;
    }

    const res = await env.ASSETS.fetch(req);
    const out = withHeaders(res, path);
    const isHtml = (out.headers.get('content-type') || '').includes('text/html');
    if (req.method === 'GET' && res.status === 200 && isHtml && !isPrefetch(req)) {
      const p = countPath(path);
      if (p) {
        const kind = isBot(req) ? 'bot' : 'human';
        ctx.waitUntil(bump(env.DB, 'INSERT INTO views (day, path, kind, n) VALUES (?, ?, ?, 1) ON CONFLICT(day, path, kind) DO UPDATE SET n = n + 1', day(), p, kind));
        const steps = p === '/chain' && kind === 'human' ? recipeSteps(url) : null;
        if (steps) ctx.waitUntil(bump(env.DB, 'INSERT INTO recipes (day, steps, n) VALUES (?, ?, 1) ON CONFLICT(day, steps) DO UPDATE SET n = n + 1', day(), steps));
      }
    }
    return out;
  },
} satisfies ExportedHandler<Env>;
