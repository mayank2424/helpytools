/** Meeting cost maths. Pure, unit tested. */

export interface Group { label: string; people: number; rate: number }
export type RateKind = 'hour' | 'year';

/** Hours in a working year used to turn a yearly salary into an hourly rate: 52 weeks of 40 hours. */
export const WORK_HOURS_PER_YEAR = 2080;

const clean = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

/** Hourly rate of one person in a group. */
export const hourly = (rate: number, kind: RateKind) => clean(rate) / (kind === 'year' ? WORK_HOURS_PER_YEAR : 1);

/** What the whole room costs per hour. */
export function costPerHour(groups: Group[], kind: RateKind): number {
  return groups.reduce((n, g) => n + Math.floor(clean(g.people)) * hourly(g.rate, kind), 0);
}

/** Cost of a meeting of `seconds` length. */
export const meetingCost = (groups: Group[], kind: RateKind, seconds: number) => costPerHour(groups, kind) * clean(seconds) / 3600;

export const headcount = (groups: Group[]) => groups.reduce((n, g) => n + Math.floor(clean(g.people)), 0);

/** Money in the chosen currency, whole units above 100, cents below. */
export function money(n: number, currency: string, locale?: string): string {
  const big = Math.abs(n) >= 100;
  return new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: big ? 0 : 2, maximumFractionDigits: big ? 0 : 2 }).format(n);
}

/** 3725 → "1:02:05", 65 → "1:05". */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
}

/** Human length for the statement: 90 → "1 min 30 s", 3600 → "1 h". */
export function lengthText(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return [h ? `${h} h` : '', m ? `${m} min` : '', r && !h ? `${r} s` : ''].filter(Boolean).join(' ') || '0 s';
}
