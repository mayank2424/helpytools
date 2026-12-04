import { describe, it, expect } from 'vitest';
import { formatElapsed, elapsed, lapRows, extremes, lapsCsv, averageLap } from './logic';

describe('formatElapsed', () => {
  it('formats hundredths and truncates', () => {
    expect(formatElapsed(0)).toBe('00:00.00');
    expect(formatElapsed(1500)).toBe('00:01.50');
    expect(formatElapsed(1509)).toBe('00:01.50');
    expect(formatElapsed(61230)).toBe('01:01.23');
    expect(formatElapsed(3723450)).toBe('1:02:03.45');
    expect(formatElapsed(-5)).toBe('00:00.00');
  });
});

describe('elapsed', () => {
  it('adds banked time to the current run', () => {
    expect(elapsed(0, 1000, 3500)).toBe(2500);
    expect(elapsed(2500, null, 99999)).toBe(2500);
    expect(elapsed(2500, 10_000, 11_000)).toBe(3500);
  });
});

describe('laps', () => {
  const rows = lapRows([1500, 4000, 5200]);
  it('splits into lap and split times', () => {
    expect(rows).toEqual([
      { n: 1, lap: 1500, split: 1500 },
      { n: 2, lap: 2500, split: 4000 },
      { n: 3, lap: 1200, split: 5200 },
    ]);
  });
  it('finds fastest and slowest', () => {
    expect(extremes(rows)).toEqual({ fastest: 2, slowest: 1 });
    expect(extremes(rows.slice(0, 1))).toBeNull();
  });
  it('averages', () => expect(averageLap(rows)).toBeCloseTo(1733.333, 3));
  it('exports CSV', () => {
    expect(lapsCsv(rows)).toBe(
      'Lap,Lap time,Split time,Lap ms,Split ms\r\n'
      + '1,00:01.50,00:01.50,1500,1500\r\n'
      + '2,00:02.50,00:04.00,2500,4000\r\n'
      + '3,00:01.20,00:05.20,1200,5200\r\n',
    );
  });
});
