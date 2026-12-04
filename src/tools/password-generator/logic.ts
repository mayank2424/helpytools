/** Cryptographically random passwords and passphrases with honest entropy figures. */

export type Rand32 = () => number;
export const cryptoU32: Rand32 = () => crypto.getRandomValues(new Uint32Array(1))[0];

/** Uniform integer in [0, n) using rejection sampling, so there is no modulo bias. */
export function randomInt(n: number, rand: Rand32 = cryptoU32): number {
  if (!Number.isInteger(n) || n < 1 || n > 2 ** 32) throw new Error('randomInt needs 1 <= n <= 2^32');
  const limit = Math.floor(2 ** 32 / n) * n;
  for (;;) {
    const x = rand();
    if (x < limit) return x % n;
  }
}

export const SETS = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!#$%&()*+,-./:;<=>?@[]^_{|}~',
  /** Lowercase hexadecimal digits. Used alone (the random hex string preset), never mixed with the sets above. */
  hex: '0123456789abcdef',
} as const;
export type SetName = keyof typeof SETS;
export const LOOKALIKE = 'Il1O0o';

export interface PasswordOpts { length: number; sets: SetName[]; avoidLookalike: boolean; requireEach: boolean }

export function poolFor(o: Pick<PasswordOpts, 'sets' | 'avoidLookalike'>): string[] {
  return o.sets.map((s) => [...SETS[s]].filter((c) => !o.avoidLookalike || !LOOKALIKE.includes(c)).join(''));
}

export function password(o: PasswordOpts, rand: Rand32 = cryptoU32): string {
  const groups = poolFor(o).filter(Boolean);
  if (!groups.length) throw new Error('Pick at least one kind of character.');
  const all = groups.join('');
  const need = o.requireEach && o.length >= groups.length;
  for (;;) {
    let s = '';
    for (let i = 0; i < o.length; i++) s += all[randomInt(all.length, rand)];
    // Regenerating until every chosen kind appears keeps the result uniform over the allowed passwords.
    if (!need || groups.every((g) => [...s].some((c) => g.includes(c)))) return s;
  }
}

/** Bits for a uniformly random string: length times log2(pool size). */
export const passwordBits = (length: number, pool: number) => (pool > 1 ? length * Math.log2(pool) : 0);

export interface PhraseOpts { words: number; separator: string; capitalize: boolean; addNumber: boolean }

export function passphrase(list: string[], o: PhraseOpts, rand: Rand32 = cryptoU32): string {
  const ws = Array.from({ length: o.words }, () => list[randomInt(list.length, rand)]);
  const out = o.capitalize ? ws.map((w) => w[0].toUpperCase() + w.slice(1)) : ws;
  if (o.addNumber) { const at = randomInt(out.length, rand); out[at] += String(randomInt(10, rand)); }
  return out.join(o.separator);
}

/** words * log2(list) plus, when a digit is added, log2(10) for the digit and log2(words) for where it goes. */
export const phraseBits = (o: PhraseOpts, listSize: number) =>
  o.words * Math.log2(listSize) + (o.addNumber ? Math.log2(10) + Math.log2(o.words) : 0);

export function strength(bits: number): { label: string; level: 0 | 1 | 2 | 3 } {
  if (bits < 40) return { label: 'Weak', level: 0 };
  if (bits < 64) return { label: 'Fair', level: 1 };
  if (bits < 90) return { label: 'Strong', level: 2 };
  return { label: 'Very strong', level: 3 };
}
