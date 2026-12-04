/** Diceware-style passphrases from the EFF Large Wordlist, with honest entropy. */
import { randomInt, cryptoU32, type Rand32 } from '../password-generator/logic';

export type Caps = 'none' | 'first' | 'all';
export interface PhraseOpts { words: number; separator: string; caps: Caps; number: boolean }

export function makePhrase(list: string[], o: PhraseOpts, rand: Rand32 = cryptoU32): string {
  if (!Number.isInteger(o.words) || o.words < 1 || o.words > 20) throw new Error('Choose between 1 and 20 words.');
  let ws = Array.from({ length: o.words }, () => list[randomInt(list.length, rand)]);
  if (o.caps === 'first') ws = ws.map((w) => w[0].toUpperCase() + w.slice(1));
  if (o.caps === 'all') ws = ws.map((w) => w.toUpperCase());
  if (o.number) { const at = randomInt(ws.length, rand); ws[at] += String(randomInt(10, rand)); }
  return ws.join(o.separator);
}

/** Bits: words x log2(list), plus log2(10) for a digit and log2(words) for where it goes. Capitals and separators add none: they are fixed choices. */
export function phraseBits(o: Pick<PhraseOpts, 'words' | 'number'>, listSize: number): number {
  return o.words * Math.log2(listSize) + (o.number ? Math.log2(10) + Math.log2(o.words) : 0);
}

/** Dice rolls for a word index in the EFF list (five dice, 11111 is the first word). */
export function diceFor(index: number): string {
  let s = '';
  for (let i = 0, n = index; i < 5; i++, n = Math.floor(n / 6)) s = String((n % 6) + 1) + s;
  return s;
}
