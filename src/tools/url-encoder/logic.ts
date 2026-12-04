/** Percent-encoding, decoding with precise errors, and a URL parser. */

export class UrlError extends Error {}

export type Scope = 'component' | 'uri';

export function encode(text: string, scope: Scope, plusSpaces = false): string {
  let out: string;
  try { out = scope === 'uri' ? encodeURI(text) : encodeURIComponent(text); } catch {
    throw new UrlError('The text contains a broken character (a lone surrogate) that cannot be encoded as UTF-8.');
  }
  // encodeURIComponent leaves !'()* alone; RFC 3986 reserves them, so encode them too for components.
  if (scope === 'component') out = out.replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return plusSpaces ? out.replace(/%20/g, '+') : out;
}

export function decode(text: string, plusSpaces = false): string {
  const src = plusSpaces ? text.replace(/\+/g, ' ') : text;
  // Find a % not followed by two hex digits.
  const bad = /%(?![0-9a-fA-F]{2})/.exec(src);
  if (bad) throw new UrlError(`Broken percent sign at position ${bad.index + 1}: "%" must be followed by two hex digits, like %20.`);
  // Decode each run of %XX so a bad UTF-8 sequence can be pointed at.
  return src.replace(/(?:%[0-9a-fA-F]{2})+/g, (run, at: number) => {
    const bytes = new Uint8Array(run.length / 3);
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(run.slice(i * 3 + 1, i * 3 + 3), 16);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch {
      throw new UrlError(`The bytes ${run.slice(0, 24)} at position ${at + 1} are not valid UTF-8 text.`);
    }
  });
}

export interface ParsedUrl {
  parts: { label: string; value: string }[];
  params: { key: string; value: string }[];
}

export function parseUrl(text: string): ParsedUrl {
  const t = text.trim();
  let u: URL;
  try { u = new URL(t); } catch {
    throw new UrlError(/^[\w.-]+\.[a-z]{2,}([/?#]|$)/i.test(t)
      ? 'That is not a full URL: add the scheme at the start, like https://.'
      : 'That is not a full URL. Include the scheme, like https://example.com/path?x=1.');
  }
  const parts = [
    { label: 'Protocol', value: u.protocol },
    { label: 'Username', value: u.username },
    { label: 'Password', value: u.password ? '(set)' : '' },
    { label: 'Host', value: u.host },
    { label: 'Hostname', value: u.hostname },
    { label: 'Port', value: u.port || (u.protocol === 'https:' ? '443 (default)' : u.protocol === 'http:' ? '80 (default)' : '') },
    { label: 'Origin', value: u.origin === 'null' ? '' : u.origin },
    { label: 'Path', value: safeDecode(u.pathname) },
    { label: 'Query', value: u.search },
    { label: 'Fragment', value: safeDecode(u.hash) },
  ].filter((p) => p.value);
  const params = Array.from(u.searchParams.entries()).map(([key, value]) => ({ key, value }));
  return { parts, params };
}

function safeDecode(s: string) { try { return decodeURIComponent(s); } catch { return s; } }
