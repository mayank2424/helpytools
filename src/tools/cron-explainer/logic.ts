/** Cron parsing (standard 5 fields, or 6 with seconds first) and next run times in local time. */

export class CronError extends Error {}

interface FieldDef { name: string; min: number; max: number; names?: string[] }

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

const SECOND: FieldDef = { name: 'Second', min: 0, max: 59 };
const MINUTE: FieldDef = { name: 'Minute', min: 0, max: 59 };
const HOUR: FieldDef = { name: 'Hour', min: 0, max: 23 };
const DOM: FieldDef = { name: 'Day of month', min: 1, max: 31 };
const MONTH: FieldDef = { name: 'Month', min: 1, max: 12, names: MONTHS };
const DOW: FieldDef = { name: 'Day of week', min: 0, max: 7, names: DAYS };

export const MACROS: Record<string, string> = {
  '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *', '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@hourly': '0 * * * *',
};

export interface CronSpec {
  /** The expression in field form (macros expanded). */
  expr: string;
  hasSeconds: boolean;
  seconds: number[]; minutes: number[]; hours: number[];
  dom: Set<number>; months: Set<number>; dow: Set<number>;
  domStar: boolean; dowStar: boolean;
  fields: { name: string; raw: string; values: number[] }[];
}

function value(tok: string, f: FieldDef): number {
  const up = tok.toUpperCase();
  if (f.names) {
    const k = f.names.indexOf(up);
    if (k >= 0) return f === MONTH ? k + 1 : k;
  }
  if (!/^\d+$/.test(tok)) {
    if (/[LW#]/i.test(tok)) throw new CronError(`${f.name}: "${tok}" uses L, W or #, which are Quartz extensions that standard cron does not support.`);
    throw new CronError(`${f.name}: "${tok}" is not a number${f.names ? ` or a name like ${f.names[1]}` : ''}.`);
  }
  const n = Number(tok);
  if (n < f.min || n > f.max) throw new CronError(`${f.name} must be between ${f.min} and ${f.max}, found ${n}.`);
  return n;
}

function parseField(raw: string, f: FieldDef): number[] {
  const set = new Set<number>();
  for (const part of raw.split(',')) {
    if (!part) throw new CronError(`${f.name}: there is an empty item in "${raw}".`);
    const [range, stepStr, extra] = part.split('/');
    if (extra !== undefined) throw new CronError(`${f.name}: "${part}" has more than one step.`);
    let step = 1;
    if (stepStr !== undefined) {
      if (!/^\d+$/.test(stepStr) || Number(stepStr) === 0) throw new CronError(`${f.name}: the step in "${part}" must be a whole number above 0.`);
      step = Number(stepStr);
    }
    let lo: number, hi: number;
    if (range === '*' || range === '?') { lo = f.min; hi = f === DOW ? 6 : f.max; }
    else if (range.includes('-')) {
      const [a, b, c] = range.split('-');
      if (c !== undefined || !a || !b) throw new CronError(`${f.name}: "${range}" is not a valid range.`);
      lo = value(a, f); hi = value(b, f);
      if (lo > hi) throw new CronError(`${f.name}: the range ${range} goes backwards. Write the smaller value first.`);
    } else {
      lo = value(range, f);
      hi = stepStr !== undefined ? (f === DOW ? 6 : f.max) : lo;
    }
    for (let v = lo; v <= hi; v += step) set.add(f === DOW && v === 7 ? 0 : v);
  }
  return [...set].sort((a, b) => a - b);
}

export function parseCron(input: string): CronSpec {
  let expr = input.trim().replace(/\s+/g, ' ');
  if (!expr) throw new CronError('Type a cron expression, for example */15 * * * *.');
  const low = expr.toLowerCase();
  if (low === '@reboot') throw new CronError('@reboot runs once when the machine starts, so it has no next run times.');
  if (low.startsWith('@')) {
    if (!MACROS[low]) throw new CronError(`${expr} is not a cron shortcut. Try @hourly, @daily, @weekly, @monthly or @yearly.`);
    expr = MACROS[low];
  }
  const parts = expr.split(' ');
  if (parts.length !== 5 && parts.length !== 6) {
    throw new CronError(`Expected 5 fields (minute, hour, day of month, month, day of week) or 6 with seconds first, but found ${parts.length}.`);
  }
  const hasSeconds = parts.length === 6;
  const [s, mi, ho, dm, mo, dw] = hasSeconds ? parts : ['0', ...parts];
  const defs: [string, FieldDef][] = [[s, SECOND], [mi, MINUTE], [ho, HOUR], [dm, DOM], [mo, MONTH], [dw, DOW]];
  const vals = defs.map(([raw, f]) => parseField(raw, f));
  return {
    expr, hasSeconds,
    seconds: vals[0], minutes: vals[1], hours: vals[2], dom: new Set(vals[3]), months: new Set(vals[4]), dow: new Set(vals[5]),
    // As in Vixie cron, a field that starts with * counts as unrestricted.
    domStar: dm.startsWith('*') || dm === '?', dowStar: dw.startsWith('*') || dw === '?',
    fields: defs.slice(hasSeconds ? 0 : 1).map(([raw, f], k) => ({ name: f.name, raw, values: vals[k + (hasSeconds ? 0 : 1)] })),
  };
}

function dayMatches(c: CronSpec, d: Date): boolean {
  const dm = c.dom.has(d.getDate());
  const dw = c.dow.has(d.getDay());
  // Vixie cron: if either field starts with *, both must match; if both are restricted, either one is enough.
  if (c.domStar || c.dowStar) return dm && dw;
  return dm || dw;
}

/** The next `n` times after `from`, in local time. Searches up to 8 years ahead (enough for 29 February). */
export function nextRuns(c: CronSpec, from: Date, n = 5): Date[] {
  const out: Date[] = [];
  const start = from.getTime();
  const y0 = from.getFullYear(), m0 = from.getMonth(), d0 = from.getDate();
  for (let day = 0; day < 366 * 8 && out.length < n; day++) {
    const date = new Date(y0, m0, d0 + day);
    if (!c.months.has(date.getMonth() + 1) || !dayMatches(c, date)) continue;
    const y = date.getFullYear(), mo = date.getMonth(), dd = date.getDate();
    for (const h of c.hours) for (const m of c.minutes) for (const s of c.seconds) {
      const t = new Date(y, mo, dd, h, m, s);
      // Skip times that do not exist on this day (clocks jumping forward).
      if (t.getDate() !== dd || t.getHours() !== h || t.getMinutes() !== m) continue;
      if (t.getTime() <= start) continue;
      out.push(t);
      if (out.length >= n) return out;
    }
  }
  return out;
}

/** Short description of a field's values for the breakdown table. */
export function describeField(f: { name: string; raw: string; values: number[] }): string {
  const all: Record<string, number> = { Second: 60, Minute: 60, Hour: 24, 'Day of month': 31, Month: 12, 'Day of week': 7 };
  if (f.values.length === all[f.name]) return 'every one';
  const label = (v: number) => (f.name === 'Month' ? MONTHS[v - 1].charAt(0) + MONTHS[v - 1].slice(1).toLowerCase() : f.name === 'Day of week' ? DAYS[v].charAt(0) + DAYS[v].slice(1).toLowerCase() : String(v));
  const list = f.values.map(label);
  return list.length > 12 ? `${list.slice(0, 12).join(', ')} and ${list.length - 12} more` : list.join(', ');
}

/** "in 3 h 12 min" style distance. */
export function fromNow(t: Date, now: Date): string {
  let s = Math.round((t.getTime() - now.getTime()) / 1000);
  if (s < 60) return `in ${s} s`;
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60);
  const parts = [d ? `${d} d` : '', h ? `${h} h` : '', !d && m ? `${m} min` : ''].filter(Boolean);
  return `in ${parts.join(' ') || '1 min'}`;
}
