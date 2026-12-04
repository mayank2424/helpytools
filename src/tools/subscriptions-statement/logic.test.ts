import { describe, it, expect } from 'vitest';
import { summarize, yearly, parseList } from './logic';

describe('subscriptions', () => {
  it('normalises every cycle to a year', () => {
    expect(yearly({ name: 'a', price: 10, cycle: 'month' })).toBe(120);
    expect(yearly({ name: 'a', price: 2, cycle: 'week' })).toBe(104);
    expect(yearly({ name: 'a', price: 30, cycle: 'quarter' })).toBe(120);
    expect(yearly({ name: 'a', price: 99, cycle: 'year' })).toBe(99);
  });
  it('totals, ranks and skips empty prices', () => {
    const s = summarize([{ name: 'Music', price: 10, cycle: 'month' }, { name: 'Backup', price: 60, cycle: 'year' }, { name: 'Blank', price: 0, cycle: 'month' }]);
    expect(s.count).toBe(2);
    expect(s.year).toBe(180);
    expect(s.month).toBe(15);
    expect(s.day).toBeCloseTo(180 / 365, 10);
    expect(s.ranked.map((r) => r.name)).toEqual(['Music', 'Backup']);
    expect(s.ranked[0].share).toBeCloseTo(2 / 3, 10);
  });
  it('reads pasted lines in several shapes', () => {
    expect(parseList('Music, 10.99, month\nCloud storage $2.99/mo\nDomain 1,200 yearly\n\nnotes without a price\nGym 25 weekly')).toEqual([
      { name: 'Music', price: 10.99, cycle: 'month' },
      { name: 'Cloud storage', price: 2.99, cycle: 'month' },
      { name: 'Domain', price: 1200, cycle: 'year' },
      { name: 'Gym', price: 25, cycle: 'week' },
    ]);
  });
});
