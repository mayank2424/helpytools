import { describe, it, expect } from 'vitest';
import { clockFace, cleanZones } from './logic';

describe('clockFace', () => {
  const t = Date.UTC(2026, 11, 2, 23, 30, 5); // Wed 2 Dec 2026 23:30:05 UTC
  it('shows the time in another zone relative to mine', () => {
    const f = clockFace('Asia/Tokyo', t, 'Europe/London');
    expect([f.city, f.time, f.seconds, f.day, f.offset, f.relative, f.dst, f.office, f.dayShift]).toEqual(['Tokyo', '08:30', '05', 'Thu 3 Dec 2026', 'UTC+9', '+9 h', 'none', false, 1]);
  });
  it('12 hour clock, DST and office hours', () => {
    const f = clockFace('Australia/Sydney', Date.UTC(2026, 11, 2, 0, 15), 'America/New_York', true);
    expect([f.time, f.offset, f.relative, f.dst, f.office, f.dayShift]).toEqual(['11:15 am', 'UTC+11', '+16 h', 'on', true, 1]);
    expect(clockFace('America/New_York', t, 'America/New_York').dst).toBe('off');
  });
  it('cleans saved lists', () => {
    expect(cleanZones(['Asia/Tokyo', 'Nope/Zone', 'Asia/Tokyo', 4, 'UTC'])).toEqual(['Asia/Tokyo', 'UTC']);
    expect(cleanZones('x')).toEqual([]);
  });
});
