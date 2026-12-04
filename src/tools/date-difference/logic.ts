import { dayNumber, diffYmd, businessDays, compare, formatYmd, type CalDate, type Ymd } from './dates';

export interface Difference {
  /** Signed: negative when the end is before the start. */
  days: number;
  ymd: Ymd;
  weeks: number;
  weekDays: number;
  months: number;
  businessDays: number;
  weekendDays: number;
  hours: number;
  reversed: boolean;
  summary: string;
}

export function difference(a: CalDate, b: CalDate, includeEnd = false, holidays: Set<number> = new Set()): Difference {
  const reversed = compare(b, a) < 0;
  const [s, e] = reversed ? [b, a] : [a, b];
  const days = dayNumber(e) - dayNumber(s) + (includeEnd ? 1 : 0);
  const ymd = diffYmd(s, includeEnd ? { ...e, ...fromNext(e) } : e);
  const bd = businessDays(s, e, includeEnd, holidays);
  const sign = reversed ? -1 : 1;
  return {
    days: sign * days, ymd, weeks: Math.floor(days / 7), weekDays: days % 7, months: ymd.years * 12 + ymd.months,
    businessDays: bd, weekendDays: days - bd - countHolidays(s, e, includeEnd, holidays), hours: days * 24, reversed,
    summary: `${days.toLocaleString('en-US')} ${days === 1 ? 'day' : 'days'} (${formatYmd(ymd)})`,
  };
}

/** The day after e, used so "include end date" counts the end day in the calendar breakdown too. */
function fromNext(e: CalDate): CalDate {
  const t = new Date(Date.UTC(2000, 0, 1));
  t.setUTCFullYear(e.y, e.m - 1, e.d + 1);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

/** Holidays that fall on weekdays inside the range (they are neither business days nor weekend days). */
function countHolidays(s: CalDate, e: CalDate, includeEnd: boolean, holidays: Set<number>): number {
  const a = dayNumber(s), b = dayNumber(e) + (includeEnd ? 1 : 0);
  let n = 0;
  for (const d of holidays) { const w = (((d + 4) % 7) + 7) % 7; if (d >= a && d < b && w !== 0 && w !== 6) n++; }
  return n;
}
