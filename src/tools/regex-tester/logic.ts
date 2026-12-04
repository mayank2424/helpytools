/** Regex matching (run inside a worker) and a plain-English explanation of common tokens. */

export interface RegexInput { pattern: string; flags: string; text: string; replace?: string | null; limit?: number }
export interface MatchInfo { index: number; end: number; text: string; groups: (string | null)[]; named: [string, string | null][] }
export interface RegexOutput { matches: MatchInfo[]; truncated: boolean; groupCount: number; replaced: string | null }

export const MATCH_LIMIT = 5000;

export function runRegex({ pattern, flags, text, replace = null, limit = MATCH_LIMIT }: RegexInput): RegexOutput {
  const re = new RegExp(pattern, flags);
  const matches: MatchInfo[] = [];
  let truncated = false;
  const groupCount = new RegExp(`${pattern}|`, flags.replace(/[gy]/g, '')).exec('')!.length - 1;
  const take = (m: RegExpExecArray) => matches.push({
    index: m.index, end: m.index + m[0].length, text: m[0],
    groups: m.slice(1).map((g) => (g === undefined ? null : g)),
    named: m.groups ? Object.entries(m.groups).map(([k, v]) => [k, v === undefined ? null : v]) : [],
  });
  if (re.global || re.sticky) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      if (matches.length >= limit) { truncated = true; break; }
      take(m);
      if (m[0] === '') re.lastIndex = advance(text, re.lastIndex, re.unicode || (re as RegExp & { unicodeSets?: boolean }).unicodeSets === true);
      if (!re.global) break;
    }
  } else {
    const m = re.exec(text);
    if (m) take(m);
  }
  const replaced = replace === null ? null : text.replace(new RegExp(pattern, flags), replace);
  return { matches, truncated, groupCount, replaced };
}

function advance(s: string, i: number, unicode: boolean): number {
  if (!unicode || i >= s.length) return i + 1;
  const c = s.charCodeAt(i);
  return c >= 0xd800 && c <= 0xdbff && i + 1 < s.length ? i + 2 : i + 1;
}

/** Which optional flags this browser understands. */
export function supportedFlags(): string[] {
  return ['g', 'i', 'm', 's', 'u', 'y', 'd', 'v'].filter((f) => { try { new RegExp('', f); return true; } catch { return false; } });
}

export interface Token { token: string; text: string; depth: number }

const ESC: Record<string, string> = {
  d: 'a digit (0 to 9)', D: 'any character that is not a digit', w: 'a word character (letter, digit or underscore)', W: 'any character that is not a word character',
  s: 'a whitespace character (space, tab, line break)', S: 'any character that is not whitespace', b: 'a word boundary', B: 'a position that is not a word boundary',
  n: 'a line feed (new line)', r: 'a carriage return', t: 'a tab', f: 'a form feed', v: 'a vertical tab', '0': 'a NUL character',
};

function quant(q: string): string {
  const lazy = q.length > 1 && q.endsWith('?') && q !== '?';
  const base = lazy ? q.slice(0, -1) : q;
  let t: string;
  if (base === '*') t = 'zero or more times';
  else if (base === '+') t = 'one or more times';
  else if (base === '?') t = 'optional (zero or one time)';
  else {
    const m = base.match(/^\{(\d+)(,(\d*))?\}$/)!;
    if (!m[2]) t = `exactly ${m[1]} ${m[1] === '1' ? 'time' : 'times'}`;
    else if (m[3] === '') t = `${m[1]} or more times`;
    else t = `between ${m[1]} and ${m[3]} times`;
  }
  return `${t}${lazy ? ', as few as possible (lazy)' : ', as many as possible'}`;
}

function describeClass(body: string): string {
  const neg = body.startsWith('^');
  const inner = neg ? body.slice(1) : body;
  const parts: string[] = [];
  let i = 0;
  while (i < inner.length) {
    let c = inner[i];
    if (c === '\\' && i + 1 < inner.length) {
      const e = inner[i + 1];
      if (ESC[e] && e !== 'b' && e !== 'B') { parts.push(ESC[e].replace(/^an? /, '').replace(/^any character that is /, '')); i += 2; continue; }
      c = e; i += 2;
    } else i++;
    if (inner[i] === '-' && i + 1 < inner.length && inner[i + 1] !== ']') {
      let d = inner[i + 1]; i += 2;
      if (d === '\\' && i < inner.length) { d = inner[i]; i++; }
      parts.push(`${c} to ${d}`);
    } else parts.push(c === ' ' ? 'a space' : c);
  }
  const list = parts.join(', ');
  return neg ? `any character except ${list || 'nothing'}` : `one of: ${list}`;
}

/** Break a pattern into tokens with short explanations. Unknown constructs are shown as literals. */
export function explainRegex(pattern: string, flags = ''): Token[] {
  const out: Token[] = [];
  let depth = 0;
  let groupNo = 0;
  let i = 0;
  let lit = '';
  const flushLit = () => { if (lit) { out.push({ token: lit, text: lit.length === 1 ? `the character "${lit}"` : `the text "${lit}"`, depth }); lit = ''; } };
  const push = (token: string, text: string, d = depth) => { flushLit(); out.push({ token, text, depth: d }); };
  while (i < pattern.length) {
    const c = pattern[i];
    // Quantifier after the previous token.
    const q = pattern.slice(i).match(/^(\*|\+|\?|\{\d+(,\d*)?\})\??/);
    if (q && (out.length || lit)) {
      if (lit.length > 1) { const last = lit.slice(-1); lit = lit.slice(0, -1); flushLit(); lit = last; }
      flushLit();
      push(q[0], quant(q[0]));
      i += q[0].length; continue;
    }
    if (c === '\\') {
      const e = pattern[i + 1] ?? '';
      if (ESC[e]) { push(`\\${e}`, ESC[e]); i += 2; continue; }
      if (/[1-9]/.test(e)) { const n = pattern.slice(i + 1).match(/^\d+/)![0]; push(`\\${n}`, `the same text as group ${n} matched`); i += 1 + n.length; continue; }
      if (e === 'k' && pattern[i + 2] === '<') { const end = pattern.indexOf('>', i); push(pattern.slice(i, end + 1), `the same text as the group named ${pattern.slice(i + 3, end)} matched`); i = end + 1; continue; }
      if ((e === 'p' || e === 'P') && pattern[i + 2] === '{') { const end = pattern.indexOf('}', i); push(pattern.slice(i, end + 1), `${e === 'P' ? 'a character without' : 'a character with'} the Unicode property ${pattern.slice(i + 3, end)}`); i = end + 1; continue; }
      if (e === 'u' && /^[0-9a-fA-F]{4}/.test(pattern.slice(i + 2))) { push(pattern.slice(i, i + 6), `the character U+${pattern.slice(i + 2, i + 6).toUpperCase()}`); i += 6; continue; }
      if (e === 'x' && /^[0-9a-fA-F]{2}/.test(pattern.slice(i + 2))) { push(pattern.slice(i, i + 4), `the character with code ${parseInt(pattern.slice(i + 2, i + 4), 16)}`); i += 4; continue; }
      lit += e; i += 2; continue;
    }
    if (c === '[') {
      let j = i + 1;
      if (pattern[j] === '^') j++;
      if (pattern[j] === ']') j++;
      while (j < pattern.length && pattern[j] !== ']') j += pattern[j] === '\\' ? 2 : 1;
      const body = pattern.slice(i + 1, j);
      push(pattern.slice(i, j + 1), describeClass(body));
      i = j + 1; continue;
    }
    if (c === '(') {
      const rest = pattern.slice(i);
      let m: RegExpMatchArray | null;
      if ((m = rest.match(/^\(\?<([A-Za-z_$][\w$]*)>/))) { groupNo++; push(m[0], `start of group ${groupNo}, named ${m[1]}`); i += m[0].length; }
      else if (rest.startsWith('(?:')) { push('(?:', 'start of a group that is not captured'); i += 3; }
      else if (rest.startsWith('(?=')) { push('(?=', 'followed by (lookahead, not part of the match)'); i += 3; }
      else if (rest.startsWith('(?!')) { push('(?!', 'not followed by (negative lookahead)'); i += 3; }
      else if (rest.startsWith('(?<=')) { push('(?<=', 'preceded by (lookbehind, not part of the match)'); i += 4; }
      else if (rest.startsWith('(?<!')) { push('(?<!', 'not preceded by (negative lookbehind)'); i += 4; }
      else { groupNo++; push('(', `start of capturing group ${groupNo}`); i++; }
      depth++; continue;
    }
    if (c === ')') { depth = Math.max(0, depth - 1); push(')', 'end of the group'); i++; continue; }
    if (c === '|') { push('|', 'or'); i++; continue; }
    if (c === '^') { push('^', flags.includes('m') ? 'the start of a line' : 'the start of the text'); i++; continue; }
    if (c === '$') { push('$', flags.includes('m') ? 'the end of a line' : 'the end of the text'); i++; continue; }
    if (c === '.') { push('.', flags.includes('s') ? 'any character, including line breaks' : 'any character except a line break'); i++; continue; }
    lit += c; i++;
  }
  flushLit();
  return out;
}

export const FLAG_TEXT: Record<string, string> = {
  g: 'global: find every match, not just the first',
  i: 'ignore case',
  m: 'multiline: ^ and $ match at each line',
  s: 'dot all: . also matches line breaks',
  u: 'Unicode: treat surrogate pairs as one character and allow \\p{...}',
  y: 'sticky: match only at the current position',
  d: 'indices: record where each group starts and ends',
  v: 'Unicode sets: the newer, stricter Unicode mode',
};

/** Name of each capturing group in order (null for unnamed ones). */
export function groupNames(pattern: string): (string | null)[] {
  const names: (string | null)[] = [];
  let inClass = false;
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === '\\') { i++; continue; }
    if (inClass) { if (c === ']') inClass = false; continue; }
    if (c === '[') { inClass = true; continue; }
    if (c !== '(') continue;
    if (pattern[i + 1] !== '?') { names.push(null); continue; }
    const m = pattern.slice(i).match(/^\(\?<([A-Za-z_$][\w$]*)>/);
    if (m) names.push(m[1]);
  }
  return names;
}
