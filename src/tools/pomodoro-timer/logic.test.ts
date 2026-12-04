import { describe, it, expect } from 'vitest';
import { phaseAt, schedule, validate, setMinutes, DEFAULTS } from './logic';

describe('pomodoro schedule', () => {
  it('alternates focus and breaks with a long break after every 4 sessions', () => {
    const kinds = schedule(DEFAULTS, 10).map((p) => `${p.kind}:${p.session}:${p.ms / 60000}`);
    expect(kinds).toEqual([
      'work:1:25', 'short:1:5', 'work:2:25', 'short:2:5', 'work:3:25', 'short:3:5', 'work:4:25', 'long:4:15',
      'work:5:25', 'short:5:5',
    ]);
  });
  it('tracks the position within a set', () => {
    expect(phaseAt(8, DEFAULTS)).toEqual({ index: 8, kind: 'work', session: 5, inSet: 1, ms: 1_500_000 });
    expect(phaseAt(7, DEFAULTS)).toEqual({ index: 7, kind: 'long', session: 4, inSet: 4, ms: 900_000 });
  });
  it('a set of 2 gives a long break every second break', () => {
    const s = { work: 50, short: 10, long: 30, every: 2 };
    expect(schedule(s, 6).map((p) => p.kind)).toEqual(['work', 'short', 'work', 'long', 'work', 'short']);
    expect(setMinutes(s)).toBe(50 * 2 + 10 + 30);
  });
  it('every = 1 makes every break long', () => {
    expect(schedule({ ...DEFAULTS, every: 1 }, 4).map((p) => p.kind)).toEqual(['work', 'long', 'work', 'long']);
  });
  it('a default set takes 130 minutes', () => expect(setMinutes(DEFAULTS)).toBe(130));
  it('validates', () => {
    expect(validate(DEFAULTS)).toBeNull();
    expect(validate({ ...DEFAULTS, work: 0 })).toBe('Focus length must be a whole number of minutes from 1 to 180.');
    expect(validate({ ...DEFAULTS, short: 2.5 })).toBe('Short break must be a whole number of minutes from 1 to 60.');
    expect(validate({ ...DEFAULTS, every: 13 })).toBe('Sessions before a long break must be from 1 to 12.');
  });
});
