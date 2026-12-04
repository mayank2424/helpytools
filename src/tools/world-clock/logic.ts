import { wallIn, offsetMinutes, isDst, observesDst, formatRelative, formatOffset, formatDay, pad2, cityOf, isValidZone, canonicalZone } from '../time-zone-converter/zones';

export interface ClockFace {
  zone: string; city: string; time: string; seconds: string; day: string; offset: string; relative: string;
  dst: 'on' | 'off' | 'none'; office: boolean; dayShift: number;
}

/** What a clock for a zone shows at an instant, relative to the viewer's zone. */
export function clockFace(zone: string, instant: number, here: string, h12 = false): ClockFace {
  const w = wallIn(zone, instant);
  const hw = wallIn(here, instant);
  const off = offsetMinutes(zone, instant);
  const hh = h12 ? `${w.h % 12 || 12}:${pad2(w.mi)} ${w.h < 12 ? 'am' : 'pm'}` : `${pad2(w.h)}:${pad2(w.mi)}`;
  return {
    zone, city: cityOf(zone), time: hh, seconds: pad2(w.s), day: formatDay(w), offset: formatOffset(off),
    relative: formatRelative(off - offsetMinutes(here, instant)),
    dst: !observesDst(zone, instant) ? 'none' : isDst(zone, instant) ? 'on' : 'off',
    office: w.weekday >= 1 && w.weekday <= 5 && w.h >= 9 && w.h < 17,
    dayShift: Math.round((Date.UTC(w.y, w.m - 1, w.d) - Date.UTC(hw.y, hw.m - 1, hw.d)) / 86400000),
  };
}

/** Saved list: valid unique zones, at most 24. */
export function cleanZones(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const out: string[] = [];
  for (const raw of list) { if (typeof raw !== 'string' || !isValidZone(raw)) continue; const z = canonicalZone(raw); if (!out.includes(z)) out.push(z); }
  return out.slice(0, 24);
}
