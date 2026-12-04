/** Word, character, sentence and paragraph counts. Pure functions, no DOM. */

/** A word: a run of letters, digits and marks (apostrophes and hyphens inside are fine). Each CJK character counts as one word, as word processors do. */
const WORD_RE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{L}\p{N}\p{M}]+(?:['’.\-][\p{L}\p{N}\p{M}]+)*/gu;

export function words(text: string): string[] {
  return text.match(WORD_RE) || [];
}

export function countWords(text: string): number {
  let n = 0;
  WORD_RE.lastIndex = 0;
  while (WORD_RE.exec(text)) n++;
  return n;
}

/** Characters as people see them (emoji and accented letters count once). */
export function countChars(text: string): number {
  // Fast path: no combining marks, joiners, variation selectors or surrogates means one code unit per character.
  if (!/[\p{M}\u200D\uFE0E\uFE0F]|[^\u0000-\uFFFF]/u.test(text)) return text.replace(/\r\n/g, '\n').length;
  const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  let n = 0;
  for (const _ of seg.segment(text.replace(/\r\n/g, '\n'))) n++;
  return n;
}

export function countCharsNoSpaces(text: string): number {
  return countChars(text.replace(/\s+/gu, ''));
}

const ABBREV = new Set(['mr', 'mrs', 'ms', 'dr', 'prof', 'sr', 'jr', 'st', 'vs', 'etc', 'e.g', 'i.e', 'inc', 'ltd', 'co', 'no', 'fig', 'approx', 'dept', 'est', 'mt', 'u.s', 'u.k', 'a.m', 'p.m']);

/** Split text into sentences. Handles common abbreviations, decimals and CJK full stops. */
export function sentences(text: string): string[] {
  const out: string[] = [];
  const re = /[.!?…。！？]+["'”’)\]]*(?=\s|$)|\n\s*\n/g;
  let start = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const end = m.index + m[0].length;
    if (m[0].startsWith('.') && m[0].length === 1) {
      const before = text.slice(start, m.index).match(/([\p{L}.]+)$/u);
      if (before && ABBREV.has(before[1].toLowerCase())) continue;
      // Single capital initial like "J. Smith".
      if (before && /^\p{Lu}$/u.test(before[1]) && /^\s+\p{Lu}/u.test(text.slice(end, end + 3))) continue;
    }
    const s = text.slice(start, end).trim();
    if (s && countWords(s) > 0) out.push(s);
    start = end;
  }
  const rest = text.slice(start).trim();
  if (rest && countWords(rest) > 0) out.push(rest);
  return out;
}

export function countSentences(text: string): number {
  return sentences(text).length;
}

/** Paragraphs are blocks separated by one or more blank lines. */
export function countParagraphs(text: string): number {
  return text.split(/\n[ \t]*\n/).filter((p) => /\S/.test(p) && countWords(p) > 0).length;
}

export function countLines(text: string): number {
  if (!text) return 0;
  return text.split(/\r\n|\r|\n/).length;
}

/** Minutes and seconds for a word count at a words-per-minute rate. */
export function duration(wordCount: number, wpm: number): string {
  if (!wordCount || wpm <= 0) return '0 s';
  const secs = Math.max(1, Math.round((wordCount / wpm) * 60));
  if (secs < 60) return `${secs} s`;
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h) return `${h} h ${m} min`;
  return s ? `${m} min ${s} s` : `${m} min`;
}

export const STOP_WORDS = new Set(`a about above after again against all am an and any are aren't as at be because been before being below between both but by can can't cannot could couldn't did didn't do does doesn't doing don't down during each few for from further had hadn't has hasn't have haven't having he he'd he'll he's her here here's hers herself him himself his how how's i i'd i'll i'm i've if in into is isn't it it's its itself just let's me more most mustn't my myself no nor not of off on once only or other ought our ours ourselves out over own same shan't she she'd she'll she's should shouldn't so some such than that that's the their theirs them themselves then there there's these they they'd they'll they're they've this those through to too under until up very was wasn't we we'd we'll we're we've were weren't what what's when when's where where's which while who who's whom why why's will with won't would wouldn't you you'd you'll you're you've your yours yourself yourselves also may might must shall one two get got like s t`.split(/\s+/));

export interface Keyword { word: string; count: number; percent: number }

/** Most used words, ignoring common English stop words and numbers. */
export function topKeywords(text: string, n = 10, ignoreStop = true): Keyword[] {
  const all = words(text);
  const counts = new Map<string, number>();
  for (const w of all) {
    const k = w.toLowerCase().replace(/’/g, "'");
    if (/^\p{N}+([.,]\p{N}+)*$/u.test(k)) continue;
    if (ignoreStop && STOP_WORDS.has(k)) continue;
    if (k.length < 2 && !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(k)) continue;
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  const total = all.length || 1;
  return Array.from(counts, ([word, count]) => ({ word, count, percent: Math.round((count / total) * 1000) / 10 }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, n);
}

export interface Stats {
  words: number; chars: number; charsNoSpaces: number; sentences: number; paragraphs: number; lines: number;
  uniqueWords: number; avgWordLength: number;
}

export function stats(text: string): Stats {
  const ws = words(text);
  const unique = new Set(ws.map((w) => w.toLowerCase()));
  const letters = ws.reduce((n, w) => n + w.length, 0);
  return {
    words: ws.length,
    chars: countChars(text),
    charsNoSpaces: countCharsNoSpaces(text),
    sentences: countSentences(text),
    paragraphs: countParagraphs(text),
    lines: countLines(text),
    uniqueWords: unique.size,
    avgWordLength: ws.length ? Math.round((letters / ws.length) * 10) / 10 : 0,
  };
}
