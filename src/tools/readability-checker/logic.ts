/**
 * Readability scores for English text. Pure functions, no DOM.
 * Flesch reading ease: 206.835 - 1.015 (words / sentences) - 84.6 (syllables / words)  (Flesch, 1948).
 * Flesch-Kincaid grade: 0.39 (words / sentences) + 11.8 (syllables / words) - 15.59  (Kincaid et al., 1975).
 */
import { words as splitWords, sentences as splitSentences } from '../word-counter/logic';

/** Estimate English syllables in a word with vowel-group rules. A heuristic, right for most common words. */
export function syllables(word: string): number {
  let w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const special: Record<string, number> = { the: 1, every: 3, everything: 4, business: 2, people: 2, area: 3, idea: 3, being: 2, create: 2, created: 3, science: 2, quiet: 2, poem: 2, real: 1, really: 2, toward: 2, towards: 2, naive: 2, maybe: 2, simile: 3, recipe: 3, ok: 2 };
  if (special[w] !== undefined) return special[w];
  w = w.replace(/(?:[^laeiouy]es|[^laeiouy]ed|[^laeiouy]e)$/, '');
  w = w.replace(/^y/, '');
  const groups = w.match(/[aeiouy]{1,3}/g);
  let n = groups ? groups.length : 1;
  if (/(?:ia|io|eo|ua|uo)/.test(w) && !/(?:tion|sion|cian|tia|cious|gious|geo)/.test(w)) n += (w.match(/(?:ia|io|eo|ua|uo)/g) || []).length;
  return Math.max(1, n);
}

export interface SentenceInfo { text: string; start: number; end: number; words: number; passive: string[] }

const BE = '(?:am|is|are|was|were|be|been|being|is\\s+being|are\\s+being|was\\s+being|were\\s+being|has\\s+been|have\\s+been|had\\s+been|will\\s+be|would\\s+be|can\\s+be|could\\s+be|should\\s+be|must\\s+be|might\\s+be|may\\s+be)';
const IRREGULAR = 'arisen|awoken|been|borne|beaten|become|begun|bent|bet|bid|bitten|bled|blown|broken|bred|brought|built|burnt|bought|caught|chosen|come|cost|crept|cut|dealt|dug|done|drawn|dreamt|driven|drunk|eaten|fallen|fed|felt|fought|found|fled|flown|forbidden|forgotten|forgiven|frozen|got|gotten|given|gone|ground|grown|hung|had|heard|hidden|hit|held|hurt|kept|known|laid|led|left|lent|let|lain|lit|lost|made|meant|met|paid|put|quit|read|ridden|rung|risen|run|said|seen|sought|sold|sent|set|shaken|shed|shone|shot|shown|shut|sung|sunk|sat|slept|slid|spoken|spent|spun|spread|stood|stolen|stuck|stung|struck|sworn|swept|swum|taken|taught|torn|told|thought|thrown|understood|woken|worn|woven|won|written';
const PASSIVE_RE = new RegExp(`\\b${BE}\\s+(?:\\w+ly\\s+)?(\\w+ed|${IRREGULAR})\\b`, 'gi');

/** Phrases that look like passive voice (a form of "to be" plus a past participle). A heuristic, not grammar parsing. */
export function passiveHints(sentence: string): string[] {
  const out: string[] = [];
  PASSIVE_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = PASSIVE_RE.exec(sentence))) {
    // "is interested", "was tired" and similar adjectives are common false positives; skip a few.
    if (/\b(?:interested|tired|excited|bored|married|worried|pleased|surprised|supposed|used|concerned|involved|related|based|located|qualified|dedicated|experienced|advanced|detailed|limited|needed|red|bed|shed|seed|need|feed|speed|indeed)$/i.test(m[1])) continue;
    out.push(m[0]);
  }
  return out;
}

export interface Report {
  words: number; sentences: number; syllables: number; ease: number; grade: number;
  wordsPerSentence: number; syllablesPerWord: number; complexWords: number;
  items: SentenceInfo[];
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function analyse(text: string): Report {
  const sents = splitSentences(text);
  const items: SentenceInfo[] = [];
  let from = 0;
  let words = 0;
  let syl = 0;
  let complex = 0;
  for (const s of sents) {
    const start = text.indexOf(s, from);
    const ws = splitWords(s);
    for (const w of ws) { const n = syllables(w); syl += n; if (n >= 3) complex++; }
    words += ws.length;
    items.push({ text: s, start, end: start + s.length, words: ws.length, passive: passiveHints(s) });
    from = start + s.length;
  }
  const S = Math.max(1, sents.length);
  const W = Math.max(1, words);
  const ease = words ? 206.835 - 1.015 * (W / S) - 84.6 * (syl / W) : 0;
  const grade = words ? 0.39 * (W / S) + 11.8 * (syl / W) - 15.59 : 0;
  return { words, sentences: sents.length, syllables: syl, ease: round1(ease), grade: round1(grade), wordsPerSentence: round1(W / S), syllablesPerWord: Math.round((syl / W) * 100) / 100, complexWords: complex, items };
}

/** Flesch's own bands for reading ease (Flesch, 1948). */
export function easeBand(score: number): { label: string; school: string } {
  if (score >= 90) return { label: 'Very easy', school: '5th grade' };
  if (score >= 80) return { label: 'Easy', school: '6th grade' };
  if (score >= 70) return { label: 'Fairly easy', school: '7th grade' };
  if (score >= 60) return { label: 'Standard', school: '8th to 9th grade' };
  if (score >= 50) return { label: 'Fairly difficult', school: '10th to 12th grade' };
  if (score >= 30) return { label: 'Difficult', school: 'College' };
  return { label: 'Very confusing', school: 'College graduate' };
}
