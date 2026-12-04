/** Sorting lines of text. Pure functions, no DOM. */

export type SortMode = 'alpha' | 'natural' | 'length' | 'reverse' | 'shuffle';

export interface SortOptions {
  mode: SortMode;
  descending?: boolean;
  caseInsensitive?: boolean;
  trim?: boolean;
  removeEmpty?: boolean;
  /** Random source for shuffle, returns [0, 1). */
  random?: () => number;
}

export function splitLines(text: string): string[] {
  return text.split(/\r\n|\r|\n/);
}

export function sortLines(text: string, o: SortOptions): string[] {
  let lines = splitLines(text);
  if (o.trim) lines = lines.map((l) => l.trim());
  if (o.removeEmpty) lines = lines.filter((l) => l.trim() !== '');
  // A trailing newline should not become an empty first line after sorting.
  else if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
  const sens = o.caseInsensitive ? 'accent' : 'variant';
  const collator = new Intl.Collator(undefined, { numeric: o.mode === 'natural', sensitivity: sens, caseFirst: 'upper' });
  let out: string[];
  switch (o.mode) {
    case 'alpha':
    case 'natural':
      out = [...lines].sort((a, b) => collator.compare(a, b) || (a < b ? -1 : a > b ? 1 : 0));
      break;
    case 'length':
      out = [...lines].sort((a, b) => [...a].length - [...b].length || collator.compare(a, b));
      break;
    case 'reverse':
      return [...lines].reverse();
    case 'shuffle': {
      out = [...lines];
      const rnd = o.random || Math.random;
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    }
  }
  return o.descending ? out.reverse() : out;
}

/** Uniform random in [0, 1) from the crypto API. */
export function cryptoRandom(): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] / 2 ** 32;
}
