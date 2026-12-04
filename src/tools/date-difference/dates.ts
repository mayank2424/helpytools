/**
 * Calendar date maths on plain dates (no time of day, no time zone), so daylight saving changes can never
 * shift a result by an hour or a day. Shared by date-difference, age-calculator and add-days-to-date.
 */

export interface CalDate { y: number; m: number; d: number }

const DAY = 86400000;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export const daysInMonth = (y: number, m: number) => [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];

/** "2026-12-02" -> date, or null when it is not a real calendar date. */
export function parseDate(s: string): CalDate | null {
  const m = /^\s*(\d{4})-(\d{1,2})-(\d{1,2})\s*$/.exec(s);
  if (!m) return null;
  const c = { y: +m[1], m: +m[2], d: +m[3] };
  if (c.y < 1 || c.m < 1 || c.m > 12 || c.d < 1 || c.d > daysInMonth(c.y, c.m)) return null;
  return c;
}

const p2 = (n: number) => String(n).padStart(2, '0');
export const isoDate = (c: CalDate) => `${String(c.y).padStart(4, '0')}-${p2(c.m)}-${p2(c.d)}`;

/** Days since 1970-01-01 (proleptic Gregorian). */
export function dayNumber(c: CalDate): number {
  const t = new Date(0);
  t.setUTCFullYear(c.y, c.m - 1, c.d);
  t.setUTCHours(0, 0, 0, 0);
  return Math.round(t.getTime() / DAY);
}

export function fromDayNumber(n: number): CalDate {
  const t = new Date(n * DAY);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

/** 0 Sunday to 6 Saturday. */
export const weekday = (c: CalDate) => (((dayNumber(c) + 4) % 7) + 7) % 7;
export const weekdayName = (c: CalDate) => WEEKDAYS[weekday(c)];
export const monthName = (m: number) => MONTHS[m - 1];

/** "Wednesday, 2 December 2026" */
export const formatLong = (c: CalDate) => `${weekdayName(c)}, ${c.d} ${MONTHS[c.m - 1]} ${c.y}`;
/** "2 Dec 2026" */
export const formatShort = (c: CalDate) => `${c.d} ${MONTHS[c.m - 1].slice(0, 3)} ${c.y}`;

export const compare = (a: CalDate, b: CalDate) => dayNumber(a) - dayNumber(b);

export function today(now = new Date()): CalDate {
  return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
}

export const addDays = (c: CalDate, n: number) => fromDayNumber(dayNumber(c) + n);

/** Add months, clamping to the end of a shorter month: 31 Jan + 1 month = 28 Feb (29 in a leap year). */
export function addMonths(c: CalDate, n: number): CalDate & { clamped: boolean } {
  const total = c.y * 12 + (c.m - 1) + n;
  const y = Math.floor(total / 12);
  const m = total - y * 12 + 1;
  const dim = daysInMonth(y, m);
  return { y, m, d: Math.min(c.d, dim), clamped: c.d > dim };
}

export const addYears = (c: CalDate, n: number) => addMonths(c, n * 12);

export const isWeekend = (c: CalDate) => { const w = weekday(c); return w === 0 || w === 6; };

/** Holidays as a set of day numbers, from lines like "2026-12-25". Bad lines are returned separately. */
export function parseHolidays(text: string): { days: Set<number>; bad: string[] } {
  const days = new Set<number>();
  const bad: string[] = [];
  for (const raw of text.split(/[\n,]+/)) {
    const s = raw.trim();
    if (!s) continue;
    const c = parseDate(s);
    if (c) days.add(dayNumber(c)); else bad.push(s);
  }
  return { days, bad };
}

/**
 * Business days (Monday to Friday, minus holidays) from a up to b. The start day counts, the end day only
 * when includeEnd is set. Negative when b is before a.
 */
export function businessDays(a: CalDate, b: CalDate, includeEnd = false, holidays: Set<number> = new Set()): number {
  let s = dayNumber(a), e = dayNumber(b);
  let sign = 1;
  if (e < s) { [s, e] = [e, s]; sign = -1; }
  const endEx = e + (includeEnd ? 1 : 0);
  const n = endEx - s;
  const full = Math.floor(n / 7);
  let count = full * 5;
  for (let d = s + full * 7; d < endEx; d++) { const w = (((d + 4) % 7) + 7) % 7; if (w !== 0 && w !== 6) count++; }
  for (const hday of holidays) { const w = (((hday + 4) % 7) + 7) % 7; if (hday >= s && hday < endEx && w !== 0 && w !== 6) count--; }
  return sign * count;
}

/** Move by n business days, skipping weekends and holidays. 0 returns the same date. */
export function addBusinessDays(c: CalDate, n: number, holidays: Set<number> = new Set()): CalDate {
  let d = dayNumber(c);
  const step = n < 0 ? -1 : 1;
  let left = Math.abs(n);
  while (left > 0) {
    d += step;
    const w = (((d + 4) % 7) + 7) % 7;
    if (w !== 0 && w !== 6 && !holidays.has(d)) left--;
  }
  return fromDayNumber(d);
}

export interface Ymd { years: number; months: number; days: number }

/**
 * Calendar difference from a to b (a on or before b): whole years and months, then the days left.
 * Month ends clamp, so 31 Jan to 28 Feb is 1 month and 29 Feb 2024 to 28 Feb 2025 is 1 year.
 */
export function diffYmd(a: CalDate, b: CalDate): Ymd {
  if (compare(a, b) > 0) return diffYmd(b, a);
  let k = (b.y - a.y) * 12 + (b.m - a.m);
  if (compare(addMonths(a, k), b) > 0) k--;
  const days = dayNumber(b) - dayNumber(addMonths(a, k));
  return { years: Math.floor(k / 12), months: k % 12, days };
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-US')} ${Math.abs(n) === 1 ? one : many}`;

/** "1 year, 2 months and 3 days" (zero parts left out, "0 days" when all are zero). */
export function formatYmd(x: Ymd): string {
  const parts = [x.years ? plural(x.years, 'year') : '', x.months ? plural(x.months, 'month') : '', x.days ? plural(x.days, 'day') : ''].filter(Boolean);
  if (!parts.length) return '0 days';
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/** ISO 8601 week number and week year. */
export function isoWeek(c: CalDate): { week: number; year: number } {
  const dn = dayNumber(c);
  const wd = ((weekday(c) + 6) % 7) + 1; // Monday 1 to Sunday 7
  const thursday = fromDayNumber(dn + 4 - wd);
  const jan1 = dayNumber({ y: thursday.y, m: 1, d: 1 });
  return { week: Math.floor((dayNumber(thursday) - jan1) / 7) + 1, year: thursday.y };
}

/** Day of the year, 1 to 366. */
export const dayOfYear = (c: CalDate) => dayNumber(c) - dayNumber({ y: c.y, m: 1, d: 1 }) + 1;
