/** Unbiased random numbers from the browser's cryptographic generator, plus list picking. */

/** A source of uniformly random 32-bit unsigned integers. */
export type Uint32Source = () => number;

export const cryptoUint32: Uint32Source = () => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0];
};

/**
 * A random integer in [0, n) with no modulo bias: values from the top, incomplete block of
 * the 2^32 range are thrown away and drawn again (rejection sampling).
 */
export function randomInt(n: number, source: Uint32Source = cryptoUint32): number {
  if (!Number.isInteger(n) || n < 1 || n > 2 ** 32) throw new RangeError('n must be an integer from 1 to 2^32');
  if (n === 1) return 0;
  const limit = Math.floor(2 ** 32 / n) * n;
  for (let i = 0; i < 1000; i++) {
    const u = source() >>> 0;
    if (u < limit) return u % n;
  }
  throw new Error('The random source kept returning out of range values.');
}

/** Turn pasted text into items: one per line, trimmed, blank lines dropped. */
export function parseItems(text: string): string[] {
  return text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
}

/** Fisher and Yates shuffle (a copy), using randomInt. */
export function shuffle<T>(items: T[], source: Uint32Source = cryptoUint32): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1, source);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Pick `count` items. With `unique`, the picks are distinct positions in the list (a partial shuffle);
 * otherwise each pick is independent and the same item can come up again.
 */
export function pick<T>(items: T[], count: number, unique: boolean, source: Uint32Source = cryptoUint32): T[] {
  if (!items.length) throw new Error('Add at least one item, one per line.');
  if (!Number.isInteger(count) || count < 1) throw new Error('Pick at least 1 item.');
  if (!unique) return Array.from({ length: count }, () => items[randomInt(items.length, source)]);
  if (count > items.length) throw new Error(`There ${items.length === 1 ? 'is only 1 item' : `are only ${items.length} items`} left to pick from. Pick fewer or start over.`);
  const a = items.slice();
  for (let i = 0; i < count; i++) {
    const j = i + randomInt(a.length - i, source);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, count);
}

/** Items not yet drawn, by position, so duplicate names in the list each get their own turn. */
export function remainingIndexes(total: number, drawn: Set<number>): number[] {
  const out: number[] = [];
  for (let i = 0; i < total; i++) if (!drawn.has(i)) out.push(i);
  return out;
}
