import { addDays, addMonths, addBusinessDays, dayNumber, type CalDate } from '../date-difference/dates';

export type Unit = 'days' | 'weeks' | 'months' | 'years' | 'business';

export interface Shifted { date: CalDate; clamped: boolean; calendarDays: number }

/** Add (or with a negative amount, subtract) days, weeks, months, years or business days. */
export function shiftDate(start: CalDate, amount: number, unit: Unit, holidays: Set<number> = new Set()): Shifted {
  let date: CalDate;
  let clamped = false;
  if (unit === 'days') date = addDays(start, amount);
  else if (unit === 'weeks') date = addDays(start, amount * 7);
  else if (unit === 'business') date = addBusinessDays(start, amount, holidays);
  else { const r = addMonths(start, unit === 'years' ? amount * 12 : amount); clamped = r.clamped; date = { y: r.y, m: r.m, d: r.d }; }
  return { date, clamped, calendarDays: dayNumber(date) - dayNumber(start) };
}

/** Parse a whole number amount such as "30", "-5" or "1,000". */
export function parseAmount(s: string): number | null {
  const t = s.replace(/[,\s_]/g, '');
  if (!/^[+-]?\d{1,7}$/.test(t)) return null;
  return Number(t);
}
