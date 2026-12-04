/** Standard Roman numerals, 1 to 3999. */

const TABLE: [string, number][] = [['M', 1000], ['CM', 900], ['D', 500], ['CD', 400], ['C', 100], ['XC', 90], ['L', 50], ['XL', 40], ['X', 10], ['IX', 9], ['V', 5], ['IV', 4], ['I', 1]];
const VALUES: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
const STRICT = /^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/;

export function toRoman(n: number): string | null {
  if (!Number.isInteger(n) || n < 1 || n > 3999) return null;
  let out = '';
  for (const [s, v] of TABLE) while (n >= v) { out += s; n -= v; }
  return out;
}

/** The parts of a numeral and their values, e.g. MCMXC -> M 1000, CM 900, XC 90. */
export function breakdown(n: number): { symbol: string; value: number }[] {
  const out: { symbol: string; value: number }[] = [];
  for (const [s, v] of TABLE) while (n >= v) { out.push({ symbol: s, value: v }); n -= v; }
  return out;
}

export type FromRoman = { ok: true; value: number } | { ok: false; error: string; suggestion?: string };

/** Read a numeral. Only standard forms are accepted; a loose reading is offered as a suggestion. */
export function fromRoman(input: string): FromRoman {
  const s = input.trim().toUpperCase();
  if (!s) return { ok: false, error: 'Type a Roman numeral.' };
  const bad = s.replace(/[IVXLCDM]/g, '');
  if (bad) return { ok: false, error: `"${bad[0]}" is not a Roman numeral letter. Use I, V, X, L, C, D and M.` };
  if (STRICT.test(s)) {
    let total = 0;
    for (let i = 0; i < s.length; i++) {
      const v = VALUES[s[i]], next = VALUES[s[i + 1]] || 0;
      total += v < next ? -v : v;
    }
    return { ok: true, value: total };
  }
  // Loose reading (additive with subtraction) to suggest the standard form.
  let loose = 0;
  for (let i = 0; i < s.length; i++) { const v = VALUES[s[i]], next = VALUES[s[i + 1]] || 0; loose += v < next ? -v : v; }
  const std = loose >= 1 && loose <= 3999 ? toRoman(loose) : null;
  if (std && std !== s) return { ok: false, error: `${s} is not a standard Roman numeral.`, suggestion: `Did you mean ${std} (${loose})?` };
  return { ok: false, error: `${s} is not a standard Roman numeral between I and MMMCMXCIX (1 to 3999).` };
}
