/**
 * Response headers for every HelpyTools response. One source of truth: the Worker applies these to what it serves and
 * scripts/postbuild.mjs writes them into dist/_headers for files served straight from the asset store.
 */

/** Pages may talk only to HelpyTools itself. blob: and data: cover files made on the device. */
export const CSP = [
  "default-src 'self'",
  // Two analytics services are allowed and nothing else: Cloudflare Web Analytics (no cookies) and
  // Google Analytics, which public/analytics.js loads only after a visitor agrees.
  "script-src 'self' 'wasm-unsafe-eval' blob: https://static.cloudflareinsights.com https://www.googletagmanager.com",
  "worker-src 'self' blob:",
  "connect-src 'self' blob: data: https://cloudflareinsights.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com",
  "img-src 'self' data: blob: https://*.google-analytics.com https://*.googletagmanager.com",
  "media-src 'self' data: blob:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  "frame-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "manifest-src 'self'",
].join('; ');

export const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': CSP,
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(self), microphone=(self), display-capture=(self), speaker-selection=(self), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), interest-cohort=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};

/** Cache policy by path. Hashed build assets are immutable; engines and fonts change rarely. */
export function cacheControl(path: string, isHtml: boolean): string {
  if (path.startsWith('/_astro/')) return 'public, max-age=31536000, immutable';
  if (path.startsWith('/fonts/')) return 'public, max-age=31536000, immutable';
  if (path.startsWith('/engines/')) return 'public, max-age=86400, stale-while-revalidate=604800';
  if (path.startsWith('/og/')) return 'public, max-age=86400';
  if (path === '/sw.js') return 'no-cache';
  if (isHtml || path === '/tools.json') return 'public, max-age=0, must-revalidate';
  return 'public, max-age=3600';
}

/** Lines for Cloudflare's _headers file (static assets served without the Worker). */
export function headersFile(): string {
  const sec = Object.entries(SECURITY_HEADERS).map(([k, v]) => `  ${k}: ${v}`).join('\n');
  const block = (pattern: string, cache: string) => `${pattern}\n${sec}\n  Cache-Control: ${cache}\n`;
  // Share images must be showable by other sites (link previews), so they are not limited to this origin.
  const open = (pattern: string, cache: string) => block(pattern, cache).replace('Cross-Origin-Resource-Policy: same-origin', 'Cross-Origin-Resource-Policy: cross-origin');
  return [
    block('/_astro/*', cacheControl('/_astro/x', false)),
    block('/fonts/*', cacheControl('/fonts/x', false)),
    block('/engines/*', cacheControl('/engines/x', false)),
    open('/og/*', cacheControl('/og/x', false)),
  ].join('\n');
}
