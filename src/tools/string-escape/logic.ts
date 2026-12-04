/** Escape and unescape strings for JSON, JavaScript, HTML, URLs, CSV and regular expressions. */
import { decode as htmlDecode } from '../html-entities/logic';
import { decode as urlDecode } from '../url-encoder/logic';

export type Lang = 'json' | 'js' | 'html' | 'url' | 'csv' | 'regex';

export const LANGS: { value: Lang; label: string }[] = [
  { value: 'json', label: 'JSON' }, { value: 'js', label: 'JavaScript' }, { value: 'html', label: 'HTML' },
  { value: 'url', label: 'URL' }, { value: 'csv', label: 'CSV' }, { value: 'regex', label: 'Regex' },
];

export class EscapeError extends Error {}

const hex = (n: number, w: number) => n.toString(16).toUpperCase().padStart(w, '0');

export function escapeJs(s: string, asciiOnly = false): string {
  let out = '';
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    switch (ch) {
      case '\\': out += '\\\\'; continue;
      case "'": out += "\\'"; continue;
      case '"': out += '\\"'; continue;
      case '`': out += '\\`'; continue;
      case '\n': out += '\\n'; continue;
      case '\r': out += '\\r'; continue;
      case '\t': out += '\\t'; continue;
      case '\b': out += '\\b'; continue;
      case '\f': out += '\\f'; continue;
      case '\v': out += '\\v'; continue;
      case '\0': out += '\\0'; continue;
    }
    if (c < 0x20 || c === 0x7f) out += `\\x${hex(c, 2)}`;
    else if (c === 0x2028 || c === 0x2029) out += `\\u${hex(c, 4)}`;
    else if (asciiOnly && c > 0x7e) out += c > 0xffff ? `\\u{${hex(c, 0)}}` : `\\u${hex(c, 4)}`;
    else out += ch;
  }
  // "${" would start a template expression inside backticks.
  return out.replace(/\$\{/g, '\\${');
}

export function unescapeJs(s: string): string {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch !== '\\') { out += ch; continue; }
    const n = s[++i];
    if (n === undefined) throw new EscapeError('The text ends with a lone backslash. Add another backslash (\\\\) for a literal one.');
    const simple: Record<string, string> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', '0': '\0' };
    if (n in simple && !(n === '0' && /[0-9]/.test(s[i + 1] || ''))) { out += simple[n]; continue; }
    if (n === 'x') {
      const h = s.slice(i + 1, i + 3);
      if (!/^[0-9a-fA-F]{2}$/.test(h)) throw new EscapeError(`Invalid \\x escape at position ${i}: it needs two hex digits.`);
      out += String.fromCharCode(parseInt(h, 16)); i += 2; continue;
    }
    if (n === 'u') {
      if (s[i + 1] === '{') {
        const end = s.indexOf('}', i);
        const h = end > 0 ? s.slice(i + 2, end) : '';
        if (!/^[0-9a-fA-F]{1,6}$/.test(h) || parseInt(h, 16) > 0x10ffff) throw new EscapeError(`Invalid \\u{...} escape at position ${i}.`);
        out += String.fromCodePoint(parseInt(h, 16)); i = end; continue;
      }
      const h = s.slice(i + 1, i + 5);
      if (!/^[0-9a-fA-F]{4}$/.test(h)) throw new EscapeError(`Invalid \\u escape at position ${i}: it needs four hex digits.`);
      out += String.fromCharCode(parseInt(h, 16)); i += 4; continue;
    }
    if (n === '\r' && s[i + 1] === '\n') { i++; continue; }
    if (n === '\n' || n === '\r' || n === ' ' || n === ' ') continue; // line continuation
    out += n; // \' \" \\ \` \$ and any other character stand for themselves
  }
  return out;
}

export function escapeCsv(s: string, always = false): string {
  const needs = always || /[",\r\n]/.test(s) || /^\s|\s$/.test(s);
  return needs ? `"${s.replace(/"/g, '""')}"` : s;
}

export function unescapeCsv(s: string): string {
  const t = s.trim();
  if (t.length >= 2 && t.startsWith('"') && t.endsWith('"')) {
    const inner = t.slice(1, -1);
    if (/(^|[^"])"([^"]|$)/.test(inner.replace(/""/g, ''))) throw new EscapeError('A quote inside a quoted CSV field must be doubled ("").');
    return inner.replace(/""/g, '"');
  }
  return s;
}

export const escapeRegex = (s: string) => s.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&');
export const unescapeRegex = (s: string) => s.replace(/\\([\\^$.*+?()[\]{}|/-])/g, '$1');

export function escapeString(s: string, lang: Lang, opts: { asciiOnly?: boolean; csvAlways?: boolean } = {}): string {
  switch (lang) {
    case 'json': {
      const j = JSON.stringify(s).slice(1, -1);
      return opts.asciiOnly ? j.replace(/[\u007f-￿]/g, (c) => `\\u${hex(c.charCodeAt(0), 4).toLowerCase()}`) : j;
    }
    case 'js': return escapeJs(s, opts.asciiOnly);
    case 'html': return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
    case 'url': return encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${hex(c.charCodeAt(0), 2)}`);
    case 'csv': return escapeCsv(s, opts.csvAlways);
    case 'regex': return escapeRegex(s);
  }
}

export function unescapeString(s: string, lang: Lang): string {
  switch (lang) {
    case 'json':
      try { return JSON.parse(`"${s}"`) as string; } catch {
        if (/(^|[^\\])(\\\\)*"/.test(s)) throw new EscapeError('There is an unescaped double quote. Inside a JSON string it must be written as \\".');
        if (/[\u0000-\u001f]/.test(s)) throw new EscapeError('A raw line break or tab is not allowed in a JSON string. Write it as \\n or \\t.');
        throw new EscapeError('This is not a valid JSON string body. Check backslash escapes such as \\n, \\" and \\u00e9.');
      }
    case 'js': return unescapeJs(s);
    case 'html': return htmlDecode(s).text;
    case 'url':
      try { return urlDecode(s); } catch (e) { throw new EscapeError(e instanceof Error ? e.message : String(e)); }
    case 'csv': return unescapeCsv(s);
    case 'regex': return unescapeRegex(s);
  }
}
