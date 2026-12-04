/** Unix timestamps to dates and back. Pure functions; the time zone is passed in so tests are exact. */

export type Unit = 'auto' | 's' | 'ms' | 'us' | 'ns';
export const UNIT_LABEL: Record<Exclude<Unit, 'auto'>, string> = { s: 'seconds', ms: 'milliseconds', us: 'microseconds', ns: 'nanoseconds' };

/** JavaScript dates cover 100 million days either side of 1970. */
export const MAX_MS = 8.64e15;

export class TimeError extends Error {}

/** Guess the unit from the number of digits (ignoring the sign). */
export function detectUnit(digits: string): Exclude<Unit, 'auto'> {
  const n = digits.replace(/^-/, '').replace(/^0+(?=\d)/, '').length;
  if (n <= 11) return 's';
  if (n <= 14) return 'ms';
  if (n <= 17) return 'us';
  return 'ns';
}

/** Parse a timestamp string to milliseconds. Accepts a decimal part for seconds and milliseconds. */
export function toMs(raw: string, unit: Unit = 'auto'): { ms: number; unit: Exclude<Unit, 'auto'> } {
  const s = raw.trim().replace(/[_,\s]/g, '');
  if (!s) throw new TimeError('Enter a Unix timestamp, for example 1767225600.');
  if (!/^-?\d+(\.\d+)?$/.test(s)) throw new TimeError(`"${raw.trim().slice(0, 40)}" is not a number. A Unix timestamp is a whole number of seconds or milliseconds, like 1767225600.`);
  const [int] = s.split('.');
  const u = unit === 'auto' ? detectUnit(int) : unit;
  let ms: number;
  if (u === 's') ms = Number(s) * 1000;
  else if (u === 'ms') ms = Number(s);
  else {
    // Micro and nanoseconds can exceed 2^53, so divide as BigInt.
    const big = BigInt(int);
    const div = u === 'us' ? 1000n : 1000000n;
    ms = Number(big / div) + Number(big % div) / Number(div);
  }
  ms = Math.round(ms * 1000) / 1000;
  if (!Number.isFinite(ms) || Math.abs(ms) > MAX_MS) throw new TimeError('That timestamp is outside the range a date can show (about 270,000 years either side of 1970).');
  return { ms, unit: u };
}

const pad = (n: number, w = 2) => String(Math.abs(n)).padStart(w, '0');

/** "Thu, 2026-01-01 05:30:00 GMT+5:30" in the given time zone. */
export function formatIn(ms: number, timeZone?: string): string {
  const d = new Date(Math.floor(ms));
  const f = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZoneName: 'shortOffset' });
  const p: Record<string, string> = {};
  for (const x of f.formatToParts(d)) p[x.type] = x.value;
  const ms3 = ((ms % 1000) + 1000) % 1000;
  const frac = ms3 ? `.${pad(Math.floor(ms3), 3)}` : '';
  return `${p.weekday}, ${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}${frac} ${p.timeZoneName.replace(/^GMT[+-]0$/, "GMT")}`;
}

export function isoUtc(ms: number): string { return new Date(Math.floor(ms)).toISOString(); }

/** ISO 8601 with the zone offset, e.g. 2026-01-01T05:30:00+05:30. */
export function isoLocal(ms: number, offsetMin: number): string {
  const d = new Date(Math.floor(ms) + offsetMin * 60000);
  const sign = offsetMin >= 0 ? '+' : '-';
  const off = offsetMin === 0 ? 'Z' : `${sign}${pad(Math.trunc(Math.abs(offsetMin) / 60))}:${pad(Math.abs(offsetMin) % 60)}`;
  const msPart = d.getUTCMilliseconds() ? `.${pad(d.getUTCMilliseconds(), 3)}` : '';
  const y = d.getUTCFullYear();
  const year = y >= 0 && y <= 9999 ? pad(y, 4) : `${y < 0 ? '-' : '+'}${pad(y, 6)}`;
  return `${year}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}${msPart}${off}`;
}

/** "in 3 hours", "2 days ago", "just now". */
export function relative(ms: number, now: number): string {
  const diff = ms - now;
  const s = Math.abs(diff) / 1000;
  if (s < 1) return 'just now';
  const steps: [number, string][] = [[60, 'second'], [3600, 'minute'], [86400, 'hour'], [86400 * 30, 'day'], [86400 * 365, 'month']];
  let n = 0, u = 'year';
  const div: Record<string, number> = { second: 1, minute: 60, hour: 3600, day: 86400, month: 86400 * 30, year: 86400 * 365.25 };
  for (const [lim, name] of steps) if (s < lim) { u = name; break; }
  n = Math.floor(s / div[u]);
  const txt = `${n} ${u}${n === 1 ? '' : 's'}`;
  return diff > 0 ? `in ${txt}` : `${txt} ago`;
}

const ISO_RE = /^([+-]?\d{4,6})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?)?\s*(Z|UTC|GMT|[+-]\d{2}:?\d{2})?$/i;

/** Read a date typed by a person. Dates without a zone are read in `assume`. */
export function parseDate(text: string, assume: 'local' | 'utc'): number {
  const t = text.trim();
  if (!t) throw new TimeError('Enter a date, for example 2026-01-01 12:00.');
  const m = ISO_RE.exec(t);
  if (m) {
    const [, y, mo, d, hh = '0', mi = '0', ss = '0', frac = '', zone] = m;
    const parts = [Number(y), Number(mo) - 1, Number(d), Number(hh), Number(mi), Number(ss), Number(frac.padEnd(3, '0').slice(0, 3))] as const;
    if (Number(mo) < 1 || Number(mo) > 12 || Number(d) < 1 || Number(d) > 31 || Number(hh) > 23 || Number(mi) > 59 || Number(ss) > 59) throw new TimeError(`"${t}" is not a real date or time.`);
    let ms: number;
    if (zone || assume === 'utc') {
      const base = new Date(0); base.setUTCFullYear(parts[0], parts[1], parts[2]); base.setUTCHours(parts[3], parts[4], parts[5], parts[6]);
      ms = base.getTime();
      if (zone && !/^(Z|UTC|GMT)$/i.test(zone)) {
        const z = zone.replace(':', '');
        const off = (Number(z.slice(1, 3)) * 60 + Number(z.slice(3, 5))) * (z[0] === '-' ? -1 : 1);
        ms -= off * 60000;
      }
    } else {
      const base = new Date(0); base.setFullYear(parts[0], parts[1], parts[2]); base.setHours(parts[3], parts[4], parts[5], parts[6]);
      ms = base.getTime();
    }
    const check = new Date(ms);
    if (Number.isNaN(check.getTime())) throw new TimeError(`"${t}" is not a real date.`);
    return ms;
  }
  const p = Date.parse(t);
  if (Number.isNaN(p)) throw new TimeError(`Could not read "${t.slice(0, 40)}" as a date. Use a format like 2026-01-01 12:00 or 2026-01-01T12:00:00Z.`);
  return p;
}
