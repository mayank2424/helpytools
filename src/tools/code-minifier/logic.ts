/**
 * Minifiers: terser for JavaScript (loaded on demand), and small conservative CSS and HTML minifiers that only
 * remove what is safe to remove (comments and whitespace), leaving strings, <pre>, <textarea> and scripts intact.
 */

export class MinifyError extends Error {}

/** CSS: drop comments (keeps /*! license comments if asked), collapse whitespace, trim around punctuation. */
export function minifyCss(src: string, keepLicense = false): string {
  const parts: string[] = [];
  let buf = '';
  let i = 0;
  const n = src.length;
  // Pass 1: split into protected pieces (strings, kept comments) and plain text with whitespace collapsed.
  const flush = () => { if (buf) { parts.push(squeeze(buf)); buf = ''; } };
  while (i < n) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      if (end < 0) throw new MinifyError(`This CSS has a comment that is never closed (starting at line ${lineAt(src, i)}).`);
      if (keepLicense && src[i + 2] === '!') { flush(); parts.push(`\u0000${src.slice(i, end + 2)}`); }
      else buf += ' ';
      i = end + 2; continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n && src[j] !== c) {
        if (src[j] === '\\') j++;
        else if (src[j] === '\n') throw new MinifyError(`This CSS has a string that is never closed (line ${lineAt(src, i)}).`);
        j++;
      }
      if (j >= n) throw new MinifyError(`This CSS has a string that is never closed (line ${lineAt(src, i)}).`);
      flush(); parts.push(`\u0000${src.slice(i, j + 1)}`);
      i = j + 1; continue;
    }
    if ((c === 'u' || c === 'U') && /^url\(\s*[^'"\s)]/i.test(src.slice(i, i + 6))) {
      const end = src.indexOf(')', i);
      if (end < 0) throw new MinifyError(`This CSS has a url( that is never closed (line ${lineAt(src, i)}).`);
      buf += 'url(';
      flush(); parts.push(`\u0000${src.slice(i + 4, end).trim()}`);
      buf = ')';
      i = end + 1; continue;
    }
    buf += c; i++;
  }
  flush();
  const out = parts.map((p) => (p.startsWith('\u0000') ? `\u0001${p.slice(1)}\u0001` : p)).join('');
  return tidyCss(out).replace(/\u0001/g, '').trim();
}

function squeeze(s: string): string { return s.replace(/\s+/g, ' '); }

/** Remove spaces that never matter. Spaces before ':' and '(' are kept (a :hover, and (max-width) need them). */
function tidyCss(s: string): string {
  // Work outside strings only: split on quoted strings again.
  const re = /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*![\s\S]*?\*\/)/;
  const segs = s.split(re);
  return segs.map((seg, k) => {
    if (k % 2 === 1) return seg;
    if (k > 0 && segs[k - 1].startsWith('/*')) seg = seg.replace(/^(\u0001?)\s+/, '$1');
    let t = seg
      .replace(/([{;]\s*[-\w]+)\s+:([^{};]*)(?=[;}])/g, '$1:$2')
      .replace(/\s*([{};,])\s*/g, '$1')
      .replace(/:\s+/g, ':')
      .replace(/\(\s+/g, '(')
      .replace(/\s+\)/g, ')')
      .replace(/\s*!important/gi, '!important')
      .replace(/;}/g, '}');
    // Combinators > and ~ outside brackets (calc and friends keep their spaces).
    t = t.replace(/\s*([>~])\s*/g, (m, op, off, all: string) => (depthAt(all, off) ? m : op));
    // + is only a combinator outside brackets; inside calc() it needs its spaces.
    t = t.replace(/\s+\+\s+/g, (m, off, all: string) => (depthAt(all, off) ? m : '+'));
    return t;
  }).join('');
}

function depthAt(s: string, off: number): number {
  let d = 0;
  for (let i = 0; i < off; i++) { if (s[i] === '(') d++; else if (s[i] === ')') d = Math.max(0, d - 1); }
  return d;
}

function lineAt(s: string, pos: number): number {
  let l = 1;
  for (let i = 0; i < pos; i++) if (s[i] === '\n') l++;
  return l;
}

const RAW = new Set(['pre', 'textarea', 'script', 'style']);
const BLOCK = new Set(['html', 'head', 'body', 'title', 'meta', 'link', 'script', 'style', 'noscript', 'base', 'div', 'p', 'ul', 'ol', 'li', 'dl', 'dt', 'dd',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'caption', 'colgroup', 'col', 'section', 'article', 'aside', 'header', 'footer', 'nav', 'main',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'form', 'fieldset', 'legend', 'figure', 'figcaption', 'blockquote', 'hr', 'br', 'pre', 'address', 'details',
  'summary', 'dialog', 'menu', 'option', 'optgroup', 'template', 'svg', '!doctype', 'picture', 'source', 'video', 'audio', 'track']);

type HTok = { t: 'tag'; name: string; raw: string } | { t: 'text'; raw: string } | { t: 'keep'; raw: string };

/** HTML: drop comments (not conditional ones), collapse whitespace in text, keep raw blocks as they are. */
export function minifyHtml(src: string, opts: { keepComments?: boolean; minifyStyles?: boolean } = {}): string {
  const toks: HTok[] = [];
  let i = 0;
  const n = src.length;
  let text = '';
  const pushText = () => { if (text) { toks.push({ t: 'text', raw: text }); text = ''; } };
  while (i < n) {
    if (src.startsWith('<!--', i)) {
      const end = src.indexOf('-->', i + 4);
      const stop = end < 0 ? n : end + 3;
      const body = src.slice(i, stop);
      if (opts.keepComments || /^<!--\[if|^<!--<!\[endif|^<!--\s*\[endif/i.test(body)) { pushText(); toks.push({ t: 'keep', raw: body }); }
      i = stop; continue;
    }
    if (src[i] === '<' && /[A-Za-z!/]/.test(src[i + 1] || '')) {
      // Find the end of the tag, honouring quoted attribute values.
      let j = i + 1;
      let q = '';
      while (j < n) {
        const c = src[j];
        if (q) { if (c === q) q = ''; }
        else if (c === '"' || c === "'") q = c;
        else if (c === '>') break;
        j++;
      }
      if (j >= n) { text += src.slice(i); break; }
      const raw = src.slice(i, j + 1);
      const m = raw.match(/^<\/?\s*([A-Za-z!][\w:-]*)/);
      const name = (m ? m[1] : '').toLowerCase();
      pushText();
      toks.push({ t: 'tag', name: raw[1] === '/' ? `/${name}` : name, raw: tidyTag(raw) });
      i = j + 1;
      if (raw[1] !== '/' && RAW.has(name) && !raw.endsWith('/>')) {
        const close = src.toLowerCase().indexOf(`</${name}`, i);
        const end = close < 0 ? n : close;
        let body = src.slice(i, end);
        if (name === 'style' && opts.minifyStyles) { try { body = minifyCss(body); } catch { /* leave it as written */ } }
        if (body) toks.push({ t: 'keep', raw: body });
        i = end;
      }
      continue;
    }
    text += src[i]; i++;
  }
  pushText();
  const isBlock = (tk: HTok | undefined) => !tk || (tk.t === 'tag' && BLOCK.has(tk.name.replace(/^\//, '')));
  let out = '';
  for (let k = 0; k < toks.length; k++) {
    const tk = toks[k];
    if (tk.t !== 'text') { out += tk.raw; continue; }
    let s = tk.raw.replace(/[ \t\n\r\f]+/g, ' ');
    if (s === ' ' && (isBlock(toks[k - 1]) || isBlock(toks[k + 1]))) continue;
    if (s.startsWith(' ') && isBlock(toks[k - 1])) s = s.slice(1);
    if (s.endsWith(' ') && isBlock(toks[k + 1])) s = s.slice(0, -1);
    out += s;
  }
  return out;
}

/** Collapse whitespace between attributes; values inside quotes are untouched. */
function tidyTag(raw: string): string {
  let out = '';
  let q = '';
  let ws = false;
  for (const c of raw) {
    if (q) { out += c; if (c === q) q = ''; continue; }
    if (/\s/.test(c)) { ws = true; continue; }
    if (ws) { if (c !== '>' && c !== '=' && !out.endsWith('=') && !out.endsWith('<')) out += ' '; ws = false; }
    if (c === '"' || c === "'") q = c;
    out += c;
  }
  return out;
}

export interface JsOptions { keepLicense: boolean; mangle: boolean; module: boolean }

export async function minifyJs(code: string, o: JsOptions): Promise<string> {
  const { minify } = await import('terser');
  try {
    const r = await minify(code, {
      compress: true, mangle: o.mangle, module: o.module, ecma: 2020,
      format: { comments: o.keepLicense ? 'some' : false },
    });
    return r.code ?? '';
  } catch (e) {
    const err = e as { message?: string; line?: number; col?: number };
    const where = err.line ? ` at line ${err.line}, column ${(err.col ?? 0) + 1}` : '';
    throw new MinifyError(`This JavaScript could not be parsed${where}: ${err.message || String(e)}.`.replace(/\.\.$/, '.'));
  }
}

export const byteLength = (s: string) => new TextEncoder().encode(s).length;

export type MinLang = 'javascript' | 'css' | 'html';
export interface MinInput { lang: MinLang; code: string; keepLicense: boolean; mangle: boolean; module: boolean; keepComments: boolean; minifyStyles: boolean }

export async function minifyAny(i: MinInput): Promise<string> {
  if (i.lang === 'javascript') return minifyJs(i.code, { keepLicense: i.keepLicense, mangle: i.mangle, module: i.module });
  if (i.lang === 'css') return minifyCss(i.code, i.keepLicense);
  return minifyHtml(i.code, { keepComments: i.keepComments, minifyStyles: i.minifyStyles });
}
