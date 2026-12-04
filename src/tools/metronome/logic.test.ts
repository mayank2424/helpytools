import { describe, it, expect } from 'vitest';
import { schedule, tapTempo, clampBpm, levelOf, METERS, tempoName } from './logic';

describe('metronome scheduler', () => {
  it('places ticks exactly one beat apart and wraps the bar', () => {
    const st = { next: 1, beat: 0, sub: 0 };
    const ticks = schedule(st, 3.01, 120, 4);
    expect(ticks.map((t) => t.time)).toEqual([1, 1.5, 2, 2.5, 3]);
    expect(ticks.map((t) => t.beat)).toEqual([0, 1, 2, 3, 0]);
    expect(st.next).toBe(3.5);
    expect(schedule(st, 3.4, 120, 4)).toEqual([]);
  });
  it('does not drift over many calls', () => {
    const st = { next: 0, beat: 0, sub: 0 };
    let all = 0; let last = 0;
    for (let t = 0.1; t < 600; t += 0.025) { all += schedule(st, t, 97, 4).length; last = t; }
    // Every tick k * 60/97 below the last look-ahead time, and the next one exactly on the grid.
    expect(all).toBe(Math.floor(last / (60 / 97)) + 1);
    expect(st.next).toBeCloseTo(all * (60 / 97), 9);
  });
  it('handles subdivisions', () => {
    const st = { next: 0, beat: 0, sub: 0 };
    const ticks = schedule(st, 1, 60, 3, 2);
    expect(ticks.map((t) => [t.time, t.beat, t.sub])).toEqual([[0, 0, 0], [0.5, 0, 1]]);
  });
  it('accents', () => {
    const six = METERS.find((m) => m.id === '6/8')!;
    expect(levelOf(six, 0, 0, true)).toBe('bar');
    expect(levelOf(six, 0, 0, false)).toBe('beat');
    expect(levelOf(six, 3, 0, true)).toBe('group');
    expect(levelOf(six, 1, 0, true)).toBe('beat');
    expect(levelOf(six, 1, 1, true)).toBe('sub');
  });
});

describe('tap tempo', () => {
  it('averages taps and resets after a pause', () => {
    expect(tapTempo([0])).toBeNull();
    expect(tapTempo([0, 500, 1000, 1500])).toBe(120);
    expect(tapTempo([0, 500, 5000, 5600, 6200])).toBe(100);
    expect(tapTempo([0, 100])).toBe(300);
    expect(clampBpm(10)).toBe(20);
    expect(tempoName(120)).toBe('Allegro');
  });
});
