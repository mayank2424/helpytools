/** Case conversions. Pure functions, no DOM. */

export type CaseId = 'upper' | 'lower' | 'title' | 'sentence' | 'camel' | 'pascal' | 'snake' | 'kebab' | 'constant';

export const CASES: { id: CaseId; label: string }[] = [
  { id: 'upper', label: 'UPPER CASE' },
  { id: 'lower', label: 'lower case' },
  { id: 'title', label: 'Title Case' },
  { id: 'sentence', label: 'Sentence case' },
  { id: 'camel', label: 'camelCase' },
  { id: 'pascal', label: 'PascalCase' },
  { id: 'snake', label: 'snake_case' },
  { id: 'kebab', label: 'kebab-case' },
  { id: 'constant', label: 'CONSTANT_CASE' },
];

/** Words kept lower case in titles unless first or last: articles, conjunctions and prepositions of three letters or fewer (AP style). */
export const SMALL_WORDS = new Set(['a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'so', 'yet', 'as', 'at', 'by', 'in', 'of', 'off', 'on', 'per', 'to', 'up', 'via', 'vs', 'vs.', 'v.', 'en', 'if']);

const upperFirst = (w: string) => (w ? w.charAt(0).toLocaleUpperCase() + w.slice(1) : w);
const hasLower = (s: string) => /\p{Ll}/u.test(s);
const hasUpper = (s: string) => /\p{Lu}/u.test(s);
/** Mostly capitals (over 70 percent of letters) reads as shouting, not as deliberate acronyms. */
const isShouting = (s: string) => { const u = (s.match(/\p{Lu}/gu) || []).length; const l = (s.match(/\p{Ll}/gu) || []).length; return u > 0 && u / (u + l) > 0.7; };

/** Words people write with deliberate capitals inside (iPhone, McDonald, NASA) are kept as typed. */
function isDeliberate(word: string, shouting: boolean): boolean {
  if (shouting) return false;
  const core = word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  if (core.length < 2) return false;
  return hasUpper(core.slice(1));
}

/** Title Case with small-word rules: first and last words, and words after a colon or dash, are always capitalised. */
export function titleCase(text: string): string {
  return text.split('\n').map((line) => {
    const shouting = isShouting(line);
    const parts = line.split(/(\s+)/);
    const wordIdx = parts.map((p, i) => (p.trim() ? i : -1)).filter((i) => i >= 0);
    const first = wordIdx[0];
    const last = wordIdx[wordIdx.length - 1];
    let afterBreak = false;
    return parts.map((p, i) => {
      if (!p.trim()) return p;
      const force = i === first || i === last || afterBreak;
      afterBreak = /[:.!?\u2014\u2013]$/.test(p) || p === '-';
      if (isDeliberate(p, shouting)) return p;
      const lower = p.toLocaleLowerCase();
      const bare = lower.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}.]+$/gu, '');
      if (!force && SMALL_WORDS.has(bare)) return lower;
      // Capitalise each part of hyphenated words, and the first letter after leading punctuation.
      return lower.replace(/(^|[-/(\["'“‘])(\p{L})/gu, (_m, a: string, b: string) => a + b.toLocaleUpperCase());
    }).join('');
  }).join('\n');
}

/** Sentence case: lower case, then a capital at the start of each sentence. Keeps "I" and deliberate capitals. */
export function sentenceCase(text: string): string {
  const shouting = isShouting(text);
  let out = text.replace(/[^\s]+/g, (w) => (isDeliberate(w, shouting) ? w : w.toLocaleLowerCase()));
  out = out.replace(/(^\s*|[.!?…]\s+|\n\s*)(["'“‘(\[]*)(\p{L})/gu, (_m, a: string, q: string, c: string) => a + q + c.toLocaleUpperCase());
  out = out.replace(/\bi\b(?=$|[\s,.!?;:'’])/g, 'I');
  return out;
}

/** Split an identifier or phrase into words: spaces, punctuation and camelCase humps all separate words. */
export function splitWords(line: string): string[] {
  return line
    .replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
    .replace(/['’]/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

function joinCase(text: string, fn: (words: string[]) => string): string {
  return text.split('\n').map((line) => (line.trim() ? fn(splitWords(line)) : line)).join('\n');
}

export function convertCase(text: string, to: CaseId): string {
  switch (to) {
    case 'upper': return text.toLocaleUpperCase();
    case 'lower': return text.toLocaleLowerCase();
    case 'title': return titleCase(text);
    case 'sentence': return sentenceCase(text);
    case 'camel': return joinCase(text, (w) => w.map((x, i) => (i ? upperFirst(x.toLocaleLowerCase()) : x.toLocaleLowerCase())).join(''));
    case 'pascal': return joinCase(text, (w) => w.map((x) => upperFirst(x.toLocaleLowerCase())).join(''));
    case 'snake': return joinCase(text, (w) => w.map((x) => x.toLocaleLowerCase()).join('_'));
    case 'kebab': return joinCase(text, (w) => w.map((x) => x.toLocaleLowerCase()).join('-'));
    case 'constant': return joinCase(text, (w) => w.map((x) => x.toLocaleUpperCase()).join('_'));
  }
}
