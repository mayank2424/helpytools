import { describe, it, expect } from 'vitest';
import { costPerHour, meetingCost, headcount, hourly, money, clock, lengthText, WORK_HOURS_PER_YEAR } from './logic';

const room = [{ label: 'Engineers', people: 4, rate: 90 }, { label: 'Managers', people: 2, rate: 120 }];

describe('meeting cost', () => {
  it('adds up the room per hour', () => {
    expect(costPerHour(room, 'hour')).toBe(600);
    expect(headcount(room)).toBe(6);
  });
  it('turns yearly salaries into hourly rates over 2080 hours', () => {
    expect(WORK_HOURS_PER_YEAR).toBe(2080);
    expect(hourly(104000, 'year')).toBe(50);
  });
  it('prices a meeting by the second', () => {
    expect(meetingCost(room, 'hour', 1800)).toBe(300);
    expect(meetingCost(room, 'hour', 1)).toBeCloseTo(600 / 3600, 10);
  });
  it('ignores blank, negative and fractional people', () => {
    expect(costPerHour([{ label: '', people: -2, rate: 50 }, { label: '', people: 2.7, rate: NaN }, { label: '', people: 1.9, rate: 10 }], 'hour')).toBe(10);
  });
  it('formats money and time', () => {
    expect(money(1234.5, 'USD', 'en-US')).toBe('$1,235');
    expect(money(12.345, 'EUR', 'en-US')).toBe('€12.35');
    expect(clock(65)).toBe('1:05');
    expect(clock(3725)).toBe('1:02:05');
    expect(lengthText(90)).toBe('1 min 30 s');
    expect(lengthText(3600)).toBe('1 h');
    expect(lengthText(0)).toBe('0 s');
  });
});
