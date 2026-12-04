import { zonedToInstant, wallIn, offsetMinutes, isDst, observesDst, zoneAbbr, formatOffset, formatRelative, formatHM, formatDay, cityOf, type WallTime } from './zones';

export interface ZoneRow {
  zone: string;
  city: string;
  time: string;
  day: string;
  offset: string;
  abbr: string;
  dst: 'on' | 'off' | 'none';
  relative: string;
  /** Day shift from the source date: -1, 0 or +1 (or more). */
  dayShift: number;
}

/** Convert a wall time in one zone into rows for other zones. */
export function convertTime(source: string, wall: WallTime, targets: string[], h12 = false): { instant: number; rows: ZoneRow[] } {
  const instant = zonedToInstant(source, wall);
  const srcOff = offsetMinutes(source, instant);
  const srcDay = Date.UTC(wall.y, wall.m - 1, wall.d);
  const rows = targets.map((zone) => {
    const w = wallIn(zone, instant);
    const off = offsetMinutes(zone, instant);
    return {
      zone, city: cityOf(zone), time: formatHM(w, h12), day: formatDay(w), offset: formatOffset(off), abbr: zoneAbbr(zone, instant),
      dst: (!observesDst(zone, instant) ? 'none' : isDst(zone, instant) ? 'on' : 'off') as ZoneRow['dst'],
      relative: formatRelative(off - srcOff),
      dayShift: Math.round((Date.UTC(w.y, w.m - 1, w.d) - srcDay) / 86400000),
    };
  });
  return { instant, rows };
}

/** Plain text summary for copying. */
export function rowsToText(rows: ZoneRow[]): string {
  return rows.map((r) => `${r.city}: ${r.time}, ${r.day} (${r.offset}${r.abbr && !r.abbr.startsWith('GMT') ? `, ${r.abbr}` : ''})`).join('\n');
}
