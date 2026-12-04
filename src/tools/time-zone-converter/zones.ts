/**
 * Time zone maths on top of Intl (IANA zones). No DOM, unit tested.
 * Shared by time-zone-converter, meeting-planner, world-clock and calendar-event-generator.
 */

export interface WallTime { y: number; m: number; d: number; h: number; mi: number; s?: number }

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function partsFormatter(zone: string): Intl.DateTimeFormat {
  let f = fmtCache.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', weekday: 'short', era: 'short' });
    fmtCache.set(zone, f);
  }
  return f;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Wall clock parts of an instant in a zone. weekday: 0 Sunday to 6 Saturday. */
export function wallIn(zone: string, instant: number): WallTime & { s: number; weekday: number } {
  const out: Record<string, string> = {};
  for (const p of partsFormatter(zone).formatToParts(new Date(instant))) out[p.type] = p.value;
  let y = Number(out.year);
  if (out.era && /^B/i.test(out.era)) y = 1 - y;
  return { y, m: Number(out.month), d: Number(out.day), h: Number(out.hour) % 24, mi: Number(out.minute), s: Number(out.second), weekday: WEEKDAYS.indexOf(out.weekday) };
}

/** Minutes east of UTC for a zone at an instant (India: 330, New York in winter: -300). */
export function offsetMinutes(zone: string, instant: number): number {
  const w = wallIn(zone, instant);
  const asUtc = Date.UTC(w.y, w.m - 1, w.d, w.h, w.mi, w.s);
  const t = Math.floor(instant / 1000) * 1000;
  return Math.round((asUtc - t) / 60000);
}

/**
 * The instant for a wall clock time in a zone. In a DST gap (the clock skips the time) the time moves
 * forward by the gap; in an overlap (the time happens twice) the earlier one wins. Same rule as RFC 5545.
 */
export function zonedToInstant(zone: string, w: WallTime): number {
  const utc = Date.UTC(w.y, w.m - 1, w.d, w.h, w.mi, w.s || 0);
  const before = offsetMinutes(zone, utc - 86400000);
  const after = offsetMinutes(zone, utc + 86400000);
  const valid = [...new Set([before, after, offsetMinutes(zone, utc)])]
    .map((o) => utc - o * 60000)
    .filter((t) => { const x = wallIn(zone, t); return x.y === w.y && x.m === w.m && x.d === w.d && x.h === w.h && x.mi === w.mi; })
    .sort((a, b) => a - b);
  if (valid.length) return valid[0];
  return utc - before * 60000;
}

/** "UTC+5:30", "UTC-4", "UTC" */
export function formatOffset(min: number): string {
  if (min === 0) return 'UTC';
  const sign = min > 0 ? '+' : '-';
  const a = Math.abs(min);
  const h = Math.floor(a / 60);
  const m = a % 60;
  return `UTC${sign}${h}${m ? `:${String(m).padStart(2, '0')}` : ''}`;
}

/** Difference between two offsets as "+5:30 h", "-9 h", "same time". */
export function formatRelative(min: number): string {
  if (min === 0) return 'same time';
  const sign = min > 0 ? '+' : '-';
  const a = Math.abs(min);
  const h = Math.floor(a / 60);
  const m = a % 60;
  return `${sign}${h}${m ? `:${String(m).padStart(2, '0')}` : ''} h`;
}

/** Standard (non DST) offset for the year of an instant: the smaller of January and July. */
export function standardOffset(zone: string, instant: number): number {
  const y = new Date(instant).getUTCFullYear();
  return Math.min(offsetMinutes(zone, Date.UTC(y, 0, 1)), offsetMinutes(zone, Date.UTC(y, 6, 1)));
}

/** Is daylight saving time in effect? Also true for southern hemisphere summers. */
export function isDst(zone: string, instant: number): boolean {
  const y = new Date(instant).getUTCFullYear();
  const jan = offsetMinutes(zone, Date.UTC(y, 0, 1));
  const jul = offsetMinutes(zone, Date.UTC(y, 6, 1));
  if (jan === jul) return false;
  return offsetMinutes(zone, instant) > Math.min(jan, jul);
}

/** Does this zone observe DST at all in the year of the instant? */
export function observesDst(zone: string, instant: number): boolean {
  const y = new Date(instant).getUTCFullYear();
  return offsetMinutes(zone, Date.UTC(y, 0, 1)) !== offsetMinutes(zone, Date.UTC(y, 6, 1));
}

export interface Transition { at: number; from: number; to: number }

/** Offset changes between two instants, found by daily sampling then a binary search to the minute. */
export function transitions(zone: string, start: number, end: number): Transition[] {
  const out: Transition[] = [];
  const DAY = 86400000;
  let t = start;
  let o = offsetMinutes(zone, t);
  while (t < end) {
    const n = Math.min(t + DAY, end);
    const on = offsetMinutes(zone, n);
    if (on !== o) {
      let lo = t, hi = n;
      while (hi - lo > 60000) { const mid = Math.floor((lo + hi) / 2 / 60000) * 60000; if (offsetMinutes(zone, mid) === o) lo = mid; else hi = mid; }
      out.push({ at: hi, from: o, to: on });
      o = on;
    }
    t = n;
  }
  return out;
}

/** Validate an IANA zone name. */
export function isValidZone(zone: string): boolean {
  try { new Intl.DateTimeFormat('en-US', { timeZone: zone }); return true; } catch { return false; }
}

/** Old zone names some browsers still report, mapped to the current IANA names. */
const ALIASES: Record<string, string> = {
  'Asia/Calcutta': 'Asia/Kolkata', 'Asia/Saigon': 'Asia/Ho_Chi_Minh', 'Asia/Katmandu': 'Asia/Kathmandu', 'Asia/Rangoon': 'Asia/Yangon',
  'Europe/Kiev': 'Europe/Kyiv', 'America/Buenos_Aires': 'America/Argentina/Buenos_Aires', 'Atlantic/Faeroe': 'Atlantic/Faroe',
  'America/Godthab': 'America/Nuuk', 'Asia/Ulan_Bator': 'Asia/Ulaanbaatar', 'Pacific/Enderbury': 'Pacific/Kanton',
  'Etc/UTC': 'UTC', 'Etc/GMT': 'UTC', 'GMT': 'UTC', 'Etc/Universal': 'UTC', 'Universal': 'UTC', 'Zulu': 'UTC',
};

/** The current name for a zone, when this browser accepts it. */
export function canonicalZone(zone: string): string {
  const c = ALIASES[zone];
  return c && isValidZone(c) ? c : zone;
}

export function localZone(): string {
  try { return canonicalZone(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'); } catch { return 'UTC'; }
}

/** Every IANA zone the browser knows, plus UTC. */
export function allZones(): string[] {
  let list: string[] = [];
  try { list = (Intl as unknown as { supportedValuesOf(k: string): string[] }).supportedValuesOf('timeZone'); } catch { /* old browser */ }
  if (!list.length) list = Object.values(CITIES);
  return Array.from(new Set(['UTC', ...list.map(canonicalZone)])).sort((a, b) => (a === 'UTC' ? -1 : b === 'UTC' ? 1 : a.localeCompare(b)));
}

/** "America/Los_Angeles" -> "Los Angeles", "UTC" -> "UTC". */
export function cityOf(zone: string): string {
  const last = zone.split('/').pop() || zone;
  return last.replace(/_/g, ' ');
}

/** Popular cities people search for, mapped to their zone. Includes cities that are not zone names. */
export const CITIES: Record<string, string> = {
  'New York': 'America/New_York', 'Washington DC': 'America/New_York', Boston: 'America/New_York', Miami: 'America/New_York', Atlanta: 'America/New_York',
  Toronto: 'America/Toronto', Montreal: 'America/Toronto', Chicago: 'America/Chicago', Dallas: 'America/Chicago', Houston: 'America/Chicago',
  Denver: 'America/Denver', Phoenix: 'America/Phoenix', 'Los Angeles': 'America/Los_Angeles', 'San Francisco': 'America/Los_Angeles',
  Seattle: 'America/Los_Angeles', Vancouver: 'America/Vancouver', Anchorage: 'America/Anchorage', Honolulu: 'Pacific/Honolulu',
  'Mexico City': 'America/Mexico_City', Bogota: 'America/Bogota', Lima: 'America/Lima', Santiago: 'America/Santiago',
  'Sao Paulo': 'America/Sao_Paulo', 'Rio de Janeiro': 'America/Sao_Paulo', 'Buenos Aires': 'America/Argentina/Buenos_Aires',
  Reykjavik: 'Atlantic/Reykjavik', London: 'Europe/London', Dublin: 'Europe/Dublin', Lisbon: 'Europe/Lisbon', Madrid: 'Europe/Madrid',
  Barcelona: 'Europe/Madrid', Paris: 'Europe/Paris', Brussels: 'Europe/Brussels', Amsterdam: 'Europe/Amsterdam', Berlin: 'Europe/Berlin',
  Munich: 'Europe/Berlin', Frankfurt: 'Europe/Berlin', Zurich: 'Europe/Zurich', Rome: 'Europe/Rome', Milan: 'Europe/Rome', Vienna: 'Europe/Vienna',
  Prague: 'Europe/Prague', Warsaw: 'Europe/Warsaw', Stockholm: 'Europe/Stockholm', Oslo: 'Europe/Oslo', Copenhagen: 'Europe/Copenhagen',
  Helsinki: 'Europe/Helsinki', Athens: 'Europe/Athens', Istanbul: 'Europe/Istanbul', Kyiv: 'Europe/Kyiv', Moscow: 'Europe/Moscow',
  Cairo: 'Africa/Cairo', Lagos: 'Africa/Lagos', Nairobi: 'Africa/Nairobi', Johannesburg: 'Africa/Johannesburg', 'Cape Town': 'Africa/Johannesburg',
  Casablanca: 'Africa/Casablanca', 'Tel Aviv': 'Asia/Jerusalem', Jerusalem: 'Asia/Jerusalem', Riyadh: 'Asia/Riyadh', Doha: 'Asia/Qatar',
  Dubai: 'Asia/Dubai', 'Abu Dhabi': 'Asia/Dubai', Tehran: 'Asia/Tehran', Karachi: 'Asia/Karachi', Lahore: 'Asia/Karachi', Kabul: 'Asia/Kabul',
  Mumbai: 'Asia/Kolkata', Delhi: 'Asia/Kolkata', 'New Delhi': 'Asia/Kolkata', Bengaluru: 'Asia/Kolkata', Bangalore: 'Asia/Kolkata',
  Hyderabad: 'Asia/Kolkata', Chennai: 'Asia/Kolkata', Pune: 'Asia/Kolkata', Kolkata: 'Asia/Kolkata', Colombo: 'Asia/Colombo',
  Kathmandu: 'Asia/Kathmandu', Dhaka: 'Asia/Dhaka', Yangon: 'Asia/Yangon', Bangkok: 'Asia/Bangkok', 'Ho Chi Minh City': 'Asia/Ho_Chi_Minh',
  Hanoi: 'Asia/Bangkok', Jakarta: 'Asia/Jakarta', Singapore: 'Asia/Singapore', 'Kuala Lumpur': 'Asia/Kuala_Lumpur', Manila: 'Asia/Manila',
  'Hong Kong': 'Asia/Hong_Kong', Shanghai: 'Asia/Shanghai', Beijing: 'Asia/Shanghai', Shenzhen: 'Asia/Shanghai', Taipei: 'Asia/Taipei',
  Seoul: 'Asia/Seoul', Tokyo: 'Asia/Tokyo', Osaka: 'Asia/Tokyo', Perth: 'Australia/Perth', Adelaide: 'Australia/Adelaide',
  Darwin: 'Australia/Darwin', Brisbane: 'Australia/Brisbane', Sydney: 'Australia/Sydney', Melbourne: 'Australia/Melbourne',
  Auckland: 'Pacific/Auckland', Wellington: 'Pacific/Auckland', Fiji: 'Pacific/Fiji',
};

export interface ZoneOption { label: string; zone: string }

/** Options for a picker: cities first ("Mumbai (Asia/Kolkata)"), then every zone ("Asia/Kolkata"). */
export function zoneOptions(): ZoneOption[] {
  const cities = Object.entries(CITIES).map(([c, z]) => ({ label: `${c} (${z})`, zone: z }));
  return [...cities, ...allZones().map((z) => ({ label: z, zone: z }))];
}

/** Resolve what someone typed: a zone id, a city, "City (Zone)", or the best search match. */
export function resolveZone(text: string): string | null {
  const q = text.trim();
  if (!q) return null;
  const m = /\(([^()]+)\)\s*$/.exec(q);
  if (m && isValidZone(m[1].trim())) return canonicalZone(m[1].trim());
  const lower = q.toLowerCase();
  const city = Object.keys(CITIES).find((c) => c.toLowerCase() === lower);
  if (city) return CITIES[city];
  const zones = allZones();
  const exact = zones.find((z) => z.toLowerCase() === lower);
  if (exact) return exact;
  const alias = Object.keys(ALIASES).find((a) => a.toLowerCase() === lower);
  if (alias) return canonicalZone(alias);
  const byCity = zones.find((z) => cityOf(z).toLowerCase() === lower);
  if (byCity) return byCity;
  return searchZones(q)[0]?.zone || null;
}

/** Search cities and zone names; prefix matches rank first. */
export function searchZones(query: string, limit = 12): ZoneOption[] {
  const q = query.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!q) return [];
  const scored: [ZoneOption, number][] = [];
  const seen = new Set<string>();
  for (const o of zoneOptions()) {
    const l = o.label.toLowerCase().replace(/_/g, ' ');
    const i = l.indexOf(q);
    if (i < 0 || seen.has(o.label)) continue;
    seen.add(o.label);
    const word = i === 0 || /[\s/(]/.test(l[i - 1]);
    scored.push([o, (i === 0 ? 0 : word ? 1 : 2) + (o.label.includes('(') ? 0 : 0.5)]);
  }
  return scored.sort((a, b) => a[1] - b[1] || a[0].label.localeCompare(b[0].label)).slice(0, limit).map(([o]) => o);
}

/** Short zone name such as "IST", "EST", "GMT+9" from the browser. */
export function zoneAbbr(zone: string, instant: number): string {
  try {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'short' }).formatToParts(new Date(instant));
    return p.find((x) => x.type === 'timeZoneName')?.value || '';
  } catch { return ''; }
}

export function zoneLongName(zone: string, instant: number): string {
  try {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'long' }).formatToParts(new Date(instant));
    return p.find((x) => x.type === 'timeZoneName')?.value || '';
  } catch { return ''; }
}

export const pad2 = (n: number) => String(n).padStart(2, '0');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "14:05" or "2:05 pm" */
export function formatHM(w: { h: number; mi: number }, h12 = false): string {
  if (!h12) return `${pad2(w.h)}:${pad2(w.mi)}`;
  const hh = w.h % 12 || 12;
  return `${hh}:${pad2(w.mi)} ${w.h < 12 ? 'am' : 'pm'}`;
}

/** "Wed 2 Dec 2026" */
export function formatDay(w: { y: number; m: number; d: number; weekday: number }): string {
  return `${DAYS[w.weekday].slice(0, 3)} ${w.d} ${MONTHS[w.m - 1]} ${w.y}`;
}

export const dayName = (i: number) => DAYS[i];
export const monthShort = (m: number) => MONTHS[m - 1];

/** Parse "2026-12-02T14:30" (datetime-local) into wall time. */
export function parseLocalInput(v: string): WallTime | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(v.trim());
  if (!m) return null;
  const w = { y: +m[1], m: +m[2], d: +m[3], h: +m[4], mi: +m[5], s: m[6] ? +m[6] : 0 };
  if (w.m < 1 || w.m > 12 || w.d < 1 || w.d > 31 || w.h > 23 || w.mi > 59) return null;
  return w;
}

export function toLocalInput(w: WallTime): string {
  return `${String(w.y).padStart(4, '0')}-${pad2(w.m)}-${pad2(w.d)}T${pad2(w.h)}:${pad2(w.mi)}`;
}
