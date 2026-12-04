import { zonedToInstant, wallIn, cityOf, formatHM, formatDay, offsetMinutes, formatOffset } from '../time-zone-converter/zones';

export type CellKind = 'work' | 'edge' | 'night';

export interface Cell { zone: string; time: string; day: string; dayShift: number; kind: CellKind; weekend: boolean }
export interface Slot { instant: number; cells: Cell[]; inHours: number; all: boolean }
export interface Plan { slots: Slot[]; ranges: { start: number; end: number }[]; offsets: string[] }

export interface PlanOptions { workStart: number; workEnd: number; skipWeekends: boolean; h12?: boolean }

/**
 * 24 one-hour slots from midnight on the date in the first zone. A cell is "work" when the whole hour sits
 * inside working hours there (and, if asked, on a weekday), "edge" for 7:00 to 22:00 otherwise, else "night".
 */
export function plan(zones: string[], date: { y: number; m: number; d: number }, o: PlanOptions): Plan {
  const base = zones[0];
  const t0 = zonedToInstant(base, { ...date, h: 0, mi: 0 });
  const baseDay = Date.UTC(date.y, date.m - 1, date.d);
  const slots: Slot[] = [];
  for (let i = 0; i < 24; i++) {
    const instant = t0 + i * 3600000;
    const cells = zones.map((zone) => {
      const w = wallIn(zone, instant);
      const start = w.h * 60 + w.mi;
      const weekend = w.weekday === 0 || w.weekday === 6;
      const inWork = start >= o.workStart * 60 && start + 60 <= o.workEnd * 60 && !(o.skipWeekends && weekend);
      const awake = start >= 7 * 60 && start + 60 <= 22 * 60;
      return {
        zone, time: formatHM(w, o.h12), day: formatDay(w), weekend,
        dayShift: Math.round((Date.UTC(w.y, w.m - 1, w.d) - baseDay) / 86400000),
        kind: (inWork ? 'work' : awake ? 'edge' : 'night') as CellKind,
      };
    });
    const inHours = cells.filter((c) => c.kind === 'work').length;
    slots.push({ instant, cells, inHours, all: inHours === zones.length });
  }
  const ranges: { start: number; end: number }[] = [];
  for (let i = 0; i < 24; i++) {
    if (!slots[i].all) continue;
    const last = ranges[ranges.length - 1];
    if (last && last.end === i) last.end = i + 1; else ranges.push({ start: i, end: i + 1 });
  }
  return { slots, ranges, offsets: zones.map((z) => formatOffset(offsetMinutes(z, t0 + 12 * 3600000))) };
}

const endTime = (zone: string, instant: number, h12?: boolean) => formatHM(wallIn(zone, instant), h12);

/** Plain text summary for chat or email. */
export function summary(zones: string[], p: Plan, o: PlanOptions): string {
  const first = p.slots[0].cells[0];
  const lines = [`Meeting times for ${first.day} (${cityOf(zones[0])})`, `Working hours ${String(o.workStart).padStart(2, '0')}:00 to ${String(o.workEnd).padStart(2, '0')}:00${o.skipWeekends ? ', weekdays only' : ''}`];
  if (!p.ranges.length) {
    const best = Math.max(...p.slots.map((s) => s.inHours));
    lines.push(`No hour works for everyone. At best ${best} of ${zones.length} places are in working hours.`);
    return lines.join('\n');
  }
  lines.push('Everyone is in working hours:');
  for (const r of p.ranges) {
    const a = p.slots[r.start].instant, b = a + (r.end - r.start) * 3600000;
    lines.push(`- ${zones.map((z) => `${endTime(z, a, o.h12)} to ${endTime(z, b, o.h12)} ${cityOf(z)}`).join(' = ')}`);
  }
  return lines.join('\n');
}
