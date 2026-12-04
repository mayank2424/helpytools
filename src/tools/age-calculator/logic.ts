import { dayNumber, diffYmd, addYears, compare, weekdayName, type CalDate, type Ymd } from '../date-difference/dates';

export interface Age {
  ymd: Ymd;
  totalMonths: number;
  totalWeeks: number;
  totalDays: number;
  bornOn: string;
  nextBirthday: CalDate;
  nextBirthdayWeekday: string;
  daysToBirthday: number;
  turning: number;
  isBirthday: boolean;
}

/**
 * Exact age on a date. People born on 29 February have their birthday on 28 February in common years
 * (the same month end rule as the date difference calculator).
 */
export function age(birth: CalDate, on: CalDate): Age | null {
  if (compare(birth, on) > 0) return null;
  const ymd = diffYmd(birth, on);
  const totalDays = dayNumber(on) - dayNumber(birth);
  let years = ymd.years;
  let next = addYears(birth, years);
  if (compare(next, on) < 0) { years++; next = addYears(birth, years); }
  const { clamped: _c, ...nextBirthday } = next;
  return {
    ymd, totalMonths: ymd.years * 12 + ymd.months, totalWeeks: Math.floor(totalDays / 7), totalDays,
    bornOn: weekdayName(birth), nextBirthday, nextBirthdayWeekday: weekdayName(nextBirthday),
    daysToBirthday: dayNumber(nextBirthday) - dayNumber(on), turning: years, isBirthday: compare(nextBirthday, on) === 0,
  };
}
