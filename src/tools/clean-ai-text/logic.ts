/**
 * Clean text pasted from ChatGPT, Claude, other AI chats and terminals. Pure functions, no DOM.
 * Dash and quote characters are written as \u escapes so this file stays plain ASCII.
 */

export interface HiddenKind { code: number; short: string; name: string }

/** Invisible characters that sneak into copied text. Emoji joiners inside emoji sequences are kept. */
export const HIDDEN: HiddenKind[] = [
  { code: 0x200B, short: 'ZWSP', name: 'Zero width space' },
  { code: 0x200C, short: 'ZWNJ', name: 'Zero width non-joiner' },
  { code: 0x200D, short: 'ZWJ', name: 'Zero width joiner' },
  { code: 0x2060, short: 'WJ', name: 'Word joiner' },
  { code: 0xFEFF, short: 'BOM', name: 'Byte order mark (zero width no-break space)' },
  { code: 0x00AD, short: 'SHY', name: 'Soft hyphen' },
  { code: 0x180E, short: 'MVS', name: 'Mongolian vowel separator' },
  { code: 0x200E, short: 'LRM', name: 'Left-to-right mark' },
  { code: 0x200F, short: 'RLM', name: 'Right-to-left mark' },
  { code: 0x061C, short: 'ALM', name: 'Arabic letter mark' },
  { code: 0x202A, short: 'LRE', name: 'Left-to-right embedding' },
  { code: 0x202B, short: 'RLE', name: 'Right-to-left embedding' },
  { code: 0x202C, short: 'PDF', name: 'Pop directional formatting' },
  { code: 0x202D, short: 'LRO', name: 'Left-to-right override' },
  { code: 0x202E, short: 'RLO', name: 'Right-to-left override' },
  { code: 0x2066, short: 'LRI', name: 'Left-to-right isolate' },
  { code: 0x2067, short: 'RLI', name: 'Right-to-left isolate' },
  { code: 0x2068, short: 'FSI', name: 'First strong isolate' },
  { code: 0x2069, short: 'PDI', name: 'Pop directional isolate' },
  { code: 0x2061, short: 'FA', name: 'Function application' },
  { code: 0x2062, short: 'IT', name: 'Invisible times' },
  { code: 0x2063, short: 'IS', name: 'Invisible separator' },
  { code: 0x2064, short: 'IP', name: 'Invisible plus' },
  { code: 0x034F, short: 'CGJ', name: 'Combining grapheme joiner' },
  { code: 0x3164, short: 'HF', name: 'Hangul filler' },
];

export const SPECIAL_SPACES: HiddenKind[] = [
  { code: 0x00A0, short: 'NBSP', name: 'Non-breaking space' },
  { code: 0x202F, short: 'NNBSP', name: 'Narrow non-breaking space' },
  { code: 0x2007, short: 'FIGSP', name: 'Figure space' },
  { code: 0x2000, short: 'NQSP', name: 'En quad' },
  { code: 0x2001, short: 'MQSP', name: 'Em quad' },
  { code: 0x2002, short: 'ENSP', name: 'En space' },
  { code: 0x2003, short: 'EMSP', name: 'Em space' },
  { code: 0x2004, short: '3/MSP', name: 'Three-per-em space' },
  { code: 0x2005, short: '4/MSP', name: 'Four-per-em space' },
  { code: 0x2006, short: '6/MSP', name: 'Six-per-em space' },
  { code: 0x2008, short: 'PUNCSP', name: 'Punctuation space' },
  { code: 0x2009, short: 'THSP', name: 'Thin space' },
  { code: 0x200A, short: 'HSP', name: 'Hair space' },
  { code: 0x205F, short: 'MMSP', name: 'Medium mathematical space' },
];

const HIDDEN_MAP = new Map(HIDDEN.map((k) => [k.code, k]));
const SPACE_MAP = new Map(SPECIAL_SPACES.map((k) => [k.code, k]));
const TAG_KIND: HiddenKind = { code: 0xE0000, short: 'TAG', name: 'Invisible tag character' };
const CTRL_KIND: HiddenKind = { code: 0x0007, short: 'CTRL', name: 'Control character' };
const ANSI_KIND: HiddenKind = { code: 0x001B, short: 'ANSI', name: 'Terminal colour code' };
const LS_KIND: HiddenKind = { code: 0x2028, short: 'LSEP', name: 'Line or paragraph separator' };

const ANSI_RE = /\u001B\[[0-?]*[ -/]*[@-~]|\u001B\][^\u0007\u001B]*(?:\u0007|\u001B\\)|\u001B[@-Z\\-_]/g;
const EXT_PICT = /\p{Extended_Pictographic}/u;

/** What kind of invisible character this is, or null. `prev`/`next` let emoji joiners through. */
export function classify(ch: string, prev = '', next = ''): HiddenKind | null {
  const cp = ch.codePointAt(0)!;
  if (cp === 0x200D && EXT_PICT.test(prev) && EXT_PICT.test(next)) return null;
  const k = HIDDEN_MAP.get(cp);
  if (k) return k;
  if (cp >= 0xE0000 && cp <= 0xE007F) return TAG_KIND;
  if (cp === 0x2028 || cp === 0x2029) return LS_KIND;
  if ((cp < 0x20 && cp !== 0x09 && cp !== 0x0A && cp !== 0x0D) || cp === 0x7F || (cp >= 0x80 && cp <= 0x9F)) return cp === 0x1B ? ANSI_KIND : CTRL_KIND;
  return null;
}

export interface Found { kind: HiddenKind; count: number }

/** Count invisible characters and special spaces. */
export function scan(text: string): { hidden: Found[]; spaces: Found[] } {
  const hidden = new Map<string, Found>();
  const spaces = new Map<string, Found>();
  const ansi = text.match(ANSI_RE);
  if (ansi) hidden.set('ANSI', { kind: ANSI_KIND, count: ansi.length });
  const plain = ansi ? text.replace(ANSI_RE, '') : text;
  const chars = Array.from(plain);
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    const cp = c.codePointAt(0)!;
    if (cp < 0x7F && cp >= 0x20) continue;
    const k = classify(c, chars[i - 1], chars[i + 1]);
    if (k) { const f = hidden.get(k.short); if (f) f.count++; else hidden.set(k.short, { kind: k, count: 1 }); continue; }
    const s = SPACE_MAP.get(cp);
    if (s) { const f = spaces.get(s.short); if (f) f.count++; else spaces.set(s.short, { kind: s, count: 1 }); }
  }
  return { hidden: [...hidden.values()], spaces: [...spaces.values()] };
}

export function removeHidden(text: string): { text: string; removed: number } {
  let removed = 0;
  let t = text.replace(ANSI_RE, () => { removed++; return ''; });
  t = t.replace(/\u2028|\u2029/g, () => { removed++; return '\n'; });
  const chars = Array.from(t);
  const out: string[] = [];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    const cp = c.codePointAt(0)!;
    if (cp >= 0x20 && cp < 0x7F) { out.push(c); continue; }
    if (classify(c, chars[i - 1], chars[i + 1])) { removed++; continue; }
    out.push(c);
  }
  return { text: out.join(''), removed };
}

export function normalizeSpaces(text: string): { text: string; count: number } {
  let count = 0;
  const t = text.replace(/[\u00A0\u202F\u2007\u2000-\u2006\u2008-\u200A\u205F]/g, () => { count++; return ' '; });
  return { text: t, count };
}

export function trimTrailing(text: string): { text: string; count: number } {
  let count = 0;
  const t = text.replace(/[ \t]+$/gm, () => { count++; return ''; });
  return { text: t, count };
}

const BOX_EDGE = /^\s*[│┃║|]\s?|\s?[│┃║|]\s*$/g;
const BOX_ONLY = /^\s*[─-╿\s]+$/;
const MARKERS = /^(\s*)[⏺●•▶❯›>](?=\s)/;

/** Remove terminal box borders, agent bullet markers (such as the record symbol Claude Code prints) and shared indentation. */
export function cleanTerminal(text: string): { text: string; changed: boolean } {
  let lines = text.split('\n');
  const nonEmpty = lines.filter((l) => l.trim());
  let changed = false;
  // Box borders: only when most lines are framed.
  const framed = nonEmpty.filter((l) => /^\s*[│┃║]/.test(l) && /[│┃║]\s*$/.test(l)).length;
  if (nonEmpty.length && framed / nonEmpty.length > 0.6) {
    lines = lines.filter((l) => !BOX_ONLY.test(l) || !l.trim()).map((l) => l.replace(BOX_EDGE, ''));
    changed = true;
  } else if (nonEmpty.some((l) => BOX_ONLY.test(l) && /[─-╿]{3,}/.test(l))) {
    lines = lines.filter((l) => !(BOX_ONLY.test(l) && /[─-╿]{3,}/.test(l)));
    changed = true;
  }
  // Agent markers at the start of a line become indentation, so continuation lines line up.
  lines = lines.map((l) => {
    if (/^\s*[⏺●]\s/.test(l)) { changed = true; return l.replace(/^(\s*)[⏺●]\s/, '$1  '); }
    return l;
  });
  void MARKERS;
  // Shared indentation.
  const indents = lines.filter((l) => l.trim()).map((l) => (l.match(/^[ \t]*/) as RegExpMatchArray)[0].replace(/\t/g, '    ').length);
  const min = indents.length ? Math.min(...indents) : 0;
  if (min > 0) {
    changed = true;
    lines = lines.map((l) => {
      let n = 0; let i = 0;
      while (i < l.length && n < min && (l[i] === ' ' || l[i] === '\t')) { n += l[i] === '\t' ? 4 : 1; i++; }
      return l.slice(i);
    });
  }
  return { text: lines.join('\n'), changed };
}

const FENCE = /^\s{0,3}(`{3,}|~{3,})/;
const LIST = /^\s*(?:[-*+•]|\d{1,3}[.)])\s+/;
const HEADING = /^\s{0,3}#{1,6}(\s|$)/;
const RULE = /^\s{0,3}(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,}|(?:=\s*){3,})$/;
const TABLE = /^\s*\|.*\||^[^|]*\|[^|]*\|/;
const QUOTE = /^\s*>/;
const INDENTED_CODE = /^(?: {4}|\t)/;

export type JoinMode = 'keep' | 'smart' | 'all';

function startsBlock(line: string): boolean {
  return LIST.test(line) || HEADING.test(line) || RULE.test(line) || TABLE.test(line) || FENCE.test(line);
}

/**
 * Rejoin lines that were broken by a fixed-width wrap (terminals, emails, PDFs), keeping paragraphs, lists,
 * headings, tables, quotes and code blocks. In 'smart' mode two lines are joined only when the next line's
 * first word would not have fitted on the previous line, which is the signature of an automatic wrap.
 */
export function rejoinLines(text: string, mode: JoinMode = 'smart'): { text: string; joined: number } {
  if (mode === 'keep') return { text, joined: 0 };
  const lines = text.split('\n');
  // Estimate the wrap width from prose lines outside code fences.
  let inFence = false;
  let width = 0;
  for (const l of lines) {
    if (FENCE.test(l)) { inFence = !inFence; continue; }
    if (!inFence && !TABLE.test(l)) width = Math.max(width, [...l].length);
  }
  const out: string[] = [];
  let joined = 0;
  inFence = false;
  let fenceMark = '';
  let prevBlank = true;
  let lastLen = 0;
  for (const line of lines) {
    const fm = line.match(FENCE);
    const physLen = lastLen;
    lastLen = [...line].length;
    if (inFence) {
      out.push(line);
      if (fm && fm[1][0] === fenceMark[0] && fm[1].length >= fenceMark.length && !line.trim().slice(fm[1].length).trim()) inFence = false;
      prevBlank = false;
      continue;
    }
    if (fm) { inFence = true; fenceMark = fm[1]; out.push(line); prevBlank = false; continue; }
    if (!line.trim()) { out.push(line); prevBlank = true; continue; }
    if (prevBlank && INDENTED_CODE.test(line) && !LIST.test(line)) { out.push(line); prevBlank = false; continue; }
    const prev = out.length ? out[out.length - 1] : '';
    const canJoin = !prevBlank && prev.trim() && !startsBlock(line) && !HEADING.test(prev) && !RULE.test(prev) && !TABLE.test(prev)
      && !FENCE.test(prev) && !/(?: {2}|\\)$/.test(prev) && (QUOTE.test(line) === QUOTE.test(prev))
      && !(INDENTED_CODE.test(prev) && !LIST.test(prev) && !/^\s+/.test(prev.replace(/^\s+/, '')) && isCodeLine(out));
    if (canJoin) {
      let body = line.trim();
      if (QUOTE.test(line)) body = body.replace(/^>\s?/, '');
      const firstWord = body.split(/\s+/)[0] || '';
      const fits = physLen + 1 + [...firstWord].length <= width;
      if (mode === 'all' || !fits) {
        const hyphen = /\p{L}-$/u.test(prev) && /^\p{L}/u.test(body);
        out[out.length - 1] = prev.replace(/\s+$/, '') + (hyphen ? '' : ' ') + body;
        joined++;
        prevBlank = false;
        continue;
      }
    }
    out.push(line);
    prevBlank = false;
  }
  return { text: out.join('\n'), joined };
}

/** True when the last pushed line belongs to an indented code block (preceded by a blank line). */
function isCodeLine(out: string[]): boolean {
  for (let i = out.length - 1; i >= 0; i--) {
    if (!out[i].trim()) return true;
    if (!INDENTED_CODE.test(out[i])) return false;
  }
  return true;
}

export type QuoteMode = 'keep' | 'straight' | 'curly';

/** Apply `fn` to text outside fenced code blocks and `inline code`. */
function outsideCode(text: string, fn: (s: string) => string): string {
  const parts = text.split(/(^\s{0,3}(?:`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^\s{0,3}(?:`{3,}|~{3,})[^\n]*$|(?![\s\S]))|`[^`\n]+`)/m);
  return parts.map((p, i) => (i % 2 ? p : fn(p))).join('');
}

export function convertQuotes(text: string, mode: QuoteMode): { text: string; count: number } {
  if (mode === 'keep') return { text, count: 0 };
  let count = 0;
  if (mode === 'straight') {
    const t = text.replace(/[‘’‚‛′]/g, () => { count++; return "'"; })
      .replace(/[“”„‟″]/g, () => { count++; return '"'; });
    return { text: t, count };
  }
  const t = outsideCode(text, (s) => s
    .replace(/(^|[\s([{\u2014\u2013-])"(?=\S)/gm, (_m, a: string) => { count++; return `${a}“`; })
    .replace(/"/g, () => { count++; return '”'; })
    .replace(/(\p{L}|\p{N})'(?=\p{L})/gu, (_m, a: string) => { count++; return `${a}’`; })
    .replace(/(^|[\s([{\u2014\u2013-])'(?=\S)/gm, (_m, a: string) => { count++; return `${a}‘`; })
    .replace(/'/g, () => { count++; return '’'; }));
  return { text: t, count };
}

/** Em and en dashes to hyphens, ellipsis to three dots, bullets to hyphens. */
export function asciiPunctuation(text: string): { text: string; count: number } {
  let count = 0;
  const t = text
    .replace(/(\p{N})\u2013(\p{N})/gu, (_m, a: string, b: string) => { count++; return `${a}-${b}`; })
    .replace(/\s*[\u2014\u2013\u2015]\s*/g, () => { count++; return ' - '; })
    .replace(/…/g, () => { count++; return '...'; })
    .replace(/^(\s*)•(\s)/gm, (_m, a: string, b: string) => { count++; return `${a}-${b}`; });
  return { text: t, count };
}

/** Remove Markdown formatting and keep the words. */
export function stripMarkdown(text: string): string {
  const lines = text.split('\n');
  const out: string[] = [];
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    let l = lines[i];
    if (FENCE.test(l)) { inFence = !inFence; continue; }
    if (inFence) { out.push(l); continue; }
    if (/^\s{0,3}\[[^\]]+\]:\s+\S/.test(l)) continue; // reference definitions
    if (/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(l)) continue; // table separator
    if (RULE.test(l) && !/^\s*=+\s*$|^\s*-+\s*$/.test(l)) { out.push(''); continue; }
    if (/^\s*(=+|-+)\s*$/.test(l) && out.length && out[out.length - 1].trim()) continue; // setext underline
    if (RULE.test(l)) { out.push(''); continue; }
    l = l.replace(/^\s{0,3}#{1,6}\s+/, '').replace(/\s+#+\s*$/, '');
    l = l.replace(/^(\s*>\s?)+/, '');
    l = l.replace(/^(\s*)[*+](\s+)/, '$1-$2').replace(/^(\s*(?:-|\d+[.)])\s+)\[[ xX]\]\s+/, '$1');
    if (/^\s*\|.*\|\s*$/.test(l)) l = l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()).join('\t');
    l = l.replace(/<br\s*\/?>/gi, ' ');
    l = l.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1')
      .replace(/<(https?:\/\/[^>\s]+)>/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, '$2')
      .replace(/(^|[^\w*])\*(?=\S)([^*\n]*?\S)\*(?!\w)/g, '$1$2')
      .replace(/(^|[^\w])_(?=\S)([^_\n]*?\S)_(?!\w)/g, '$1$2')
      .replace(/~~(?=\S)([\s\S]*?\S)~~/g, '$1')
      .replace(/\\([\\`*_{}[\]()#+\-.!|>~])/g, '$1');
    out.push(l);
  }
  return out.join('\n');
}

export interface CleanOptions {
  hidden?: boolean;
  spaces?: boolean;
  trailing?: boolean;
  terminal?: boolean;
  join?: JoinMode;
  quotes?: QuoteMode;
  ascii?: boolean;
  markdown?: boolean;
  blankLines?: boolean;
}

export interface CleanReport {
  hidden: number; spaces: number; trailing: number; joined: number; quotes: number; ascii: number;
  terminal: boolean; markdown: boolean; blankLines: number;
}

export const DEFAULTS: Required<CleanOptions> = { hidden: true, spaces: true, trailing: true, terminal: true, join: 'smart', quotes: 'keep', ascii: false, markdown: false, blankLines: true };

export function clean(input: string, opts: CleanOptions = {}): { text: string; report: CleanReport } {
  const o = { ...DEFAULTS, ...opts };
  const r: CleanReport = { hidden: 0, spaces: 0, trailing: 0, joined: 0, quotes: 0, ascii: 0, terminal: false, markdown: false, blankLines: 0 };
  let t = input.replace(/\r\n?/g, '\n');
  if (o.hidden) { const x = removeHidden(t); t = x.text; r.hidden = x.removed; }
  if (o.spaces) { const x = normalizeSpaces(t); t = x.text; r.spaces = x.count; }
  if (o.terminal) { const x = cleanTerminal(t); t = x.text; r.terminal = x.changed; }
  if (o.trailing) { const x = trimTrailing(t); t = x.text; r.trailing = x.count; }
  if (o.join !== 'keep') { const x = rejoinLines(t, o.join); t = x.text; r.joined = x.joined; }
  if (o.markdown) { const s = stripMarkdown(t); r.markdown = s !== t; t = s; }
  if (o.quotes !== 'keep') { const x = convertQuotes(t, o.quotes); t = x.text; r.quotes = x.count; }
  if (o.ascii) { const x = asciiPunctuation(t); t = x.text; r.ascii = x.count; }
  if (o.blankLines) {
    t = t.replace(/\n{3,}/g, (m) => { r.blankLines += m.length - 2; return '\n\n'; });
    const lead = t.match(/^\n+/);
    if (lead) { r.blankLines += lead[0].length; t = t.slice(lead[0].length); }
    t = t.replace(/\n+$/, '\n');
    if (!input.endsWith('\n')) t = t.replace(/\n$/, '');
  }
  return { text: t, report: r };
}
