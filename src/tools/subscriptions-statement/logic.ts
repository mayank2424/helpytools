/** Subscription totals. Pure, unit tested. */

export type Cycle = 'week' | 'month' | 'quarter' | 'year';
export interface Sub { name: string; price: number; cycle: Cycle }

export const PER_YEAR: Record<Cycle, number> = { week: 52, month: 12, quarter: 4, year: 1 };

const ok = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

export const yearly = (s: Sub) => ok(s.price) * PER_YEAR[s.cycle];

export interface Summary { count: number; year: number; month: number; day: number; ranked: (Sub & { year: number; share: number })[] }

export function summarize(subs: Sub[]): Summary {
  const live = subs.filter((s) => ok(s.price) > 0);
  const year = live.reduce((n, s) => n + yearly(s), 0);
  const ranked = live.map((s) => ({ ...s, year: yearly(s), share: year ? yearly(s) / year : 0 })).sort((a, b) => b.year - a.year);
  return { count: live.length, year, month: year / 12, day: year / 365, ranked };
}

const CYCLE_WORDS: [RegExp, Cycle][] = [[/^(w|wk|week|weekly)$/i, 'week'], [/^(m|mo|mon|month|monthly|pm)$/i, 'month'], [/^(q|qtr|quarter|quarterly)$/i, 'quarter'], [/^(y|yr|year|yearly|annual|annually|pa)$/i, 'year']];

/**
 * Read pasted lines such as "Music, 10.99, month" or "Cloud storage 2.99/mo" or a CSV export.
 * Lines without a price are skipped; the cycle defaults to month.
 */
export function parseList(text: string): Sub[] {
  const out: Sub[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = /(-?\d[\d,]*(?:\.\d+)?)/.exec(line.replace(/(\d),(\d{3})\b/g, '$1$2'));
    if (!m) continue;
    const price = Number(m[1].replace(/,/g, ''));
    if (!(price > 0)) continue;
    const normalized = line.replace(/(\d),(\d{3})\b/g, '$1$2');
    const after = normalized.slice(normalized.indexOf(m[1]) + m[1].length);
    const words = after.split(/[\s,;/|\t]+/).filter(Boolean);
    const cycle = words.map((w) => CYCLE_WORDS.find(([re]) => re.test(w.replace(/[^a-z]/gi, '')))?.[1]).find(Boolean) || 'month';
    const name = normalized.slice(0, normalized.indexOf(m[1])).replace(/[\s,;:|\t$€£₹¥-]+$/u, '').replace(/^["']|["']$/g, '').trim() || 'Subscription';
    out.push({ name, price, cycle });
  }
  return out;
}
