import { describe, it, expect } from 'vitest';
import { plan, summary } from './logic';

const O = { workStart: 9, workEnd: 17, skipWeekends: true };

describe('meeting planner', () => {
  it('finds the overlap between London and New York in winter', () => {
    const z = ['Europe/London', 'America/New_York'];
    const p = plan(z, { y: 2026, m: 12, d: 2 }, O);
    expect(p.ranges).toEqual([{ start: 14, end: 17 }]);
    expect(p.offsets).toEqual(['UTC', 'UTC-5']);
    expect(p.slots[14].cells.map((c) => [c.time, c.kind])).toEqual([['14:00', 'work'], ['09:00', 'work']]);
    expect(p.slots[3].cells[1]).toMatchObject({ time: '22:00', kind: 'night', dayShift: -1 });
    expect(summary(z, p, O)).toBe('Meeting times for Wed 2 Dec 2026 (London)\nWorking hours 09:00 to 17:00, weekdays only\nEveryone is in working hours:\n- 14:00 to 17:00 London = 09:00 to 12:00 New York');
  });
  it('follows DST: mid March New York has moved, London has not', () => {
    const p = plan(['Europe/London', 'America/New_York'], { y: 2026, m: 3, d: 16 }, O);
    expect(p.ranges).toEqual([{ start: 13, end: 17 }]);
  });
  it('a base zone DST day skips the missing hour', () => {
    const p = plan(['America/New_York', 'UTC'], { y: 2026, m: 3, d: 8 }, { ...O, skipWeekends: false });
    expect(p.slots.slice(0, 4).map((s) => s.cells[0].time)).toEqual(['00:00', '01:00', '03:00', '04:00']);
  });
  it('half hour zones need the whole hour inside working hours', () => {
    const z = ['Europe/London', 'America/New_York', 'Asia/Kolkata'];
    const p = plan(z, { y: 2026, m: 12, d: 2 }, O);
    expect(p.ranges).toEqual([]);
    expect(p.slots[4].cells[2]).toMatchObject({ time: '09:30', kind: 'work' });
    expect(summary(z, p, O).split('\n')[2]).toBe('No hour works for everyone. At best 2 of 3 places are in working hours.');
  });
  it('weekends', () => {
    const p = plan(['Asia/Tokyo', 'America/Los_Angeles'], { y: 2026, m: 12, d: 7 }, O); // Monday in Tokyo is Sunday in Los Angeles
    expect(p.ranges).toEqual([]);
    const q = plan(['Asia/Tokyo', 'America/Los_Angeles'], { y: 2026, m: 12, d: 7 }, { ...O, skipWeekends: false });
    expect(q.ranges).toEqual([{ start: 9, end: 10 }]);
  });
});
