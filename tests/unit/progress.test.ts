// @vitest-environment happy-dom
import { describe, it, expect, beforeEach } from 'vitest';
import { getProgress, recordJob, isEnabled, setEnabled } from '../../src/kit/progress';

describe('progress', () => {
  beforeEach(() => localStorage.clear());

  it('first job: level 1, first-job badge, one category stamped', () => {
    const r = recordJob('pdf', '2026-12-04');
    expect(r.progress.jobs).toBe(1);
    expect(r.progress.level).toBe(1);
    expect(r.newBadges).toEqual(['first-job']);
    expect(r.progress.cats).toEqual(['pdf']);
    expect(r.levelUp).toBe(false);
  });

  it('third job levels up to 2 and nextAt points at the next level', () => {
    recordJob('pdf', '2026-12-04'); recordJob('pdf', '2026-12-04');
    const r = recordJob('image', '2026-12-04');
    expect(r.progress.level).toBe(2);
    expect(r.levelUp).toBe(true);
    expect(r.progress.nextAt).toBe(12);
    expect(r.progress.cats).toEqual(['pdf', 'image']);
  });

  it('streak: same day keeps, next day adds, a gap resets', () => {
    recordJob('pdf', '2026-12-04');
    expect(recordJob('pdf', '2026-12-04').progress.streak).toBe(1);
    expect(recordJob('pdf', '2026-12-05').progress.streak).toBe(2);
    expect(recordJob('pdf', '2026-12-08').progress.streak).toBe(1);
  });

  it('awards five-categories and ten-jobs once', () => {
    let last = recordJob('pdf', '2026-12-04');
    for (const c of ['image', 'video', 'audio', 'text']) last = recordJob(c, '2026-12-04');
    expect(last.newBadges).toEqual(['five-categories']);
    for (let i = 0; i < 5; i++) last = recordJob('pdf', '2026-12-04');
    expect(last.newBadges).toEqual(['ten-jobs']);
    expect(recordJob('pdf', '2026-12-04').newBadges).toEqual([]);
  });

  it('corrupt storage gives defaults', () => {
    localStorage.setItem('helpytools:progress', '{{{');
    expect(getProgress()).toMatchObject({ jobs: 0, level: 1, streak: 0, cats: [], badges: [] });
    localStorage.setItem('helpytools:progress', JSON.stringify({ jobs: -5, cats: ['pdf', 7, '<x>'], badges: 'no' }));
    expect(getProgress()).toMatchObject({ jobs: 0, cats: ['pdf'], badges: [] });
  });

  it('turning it off clears progress and records nothing', () => {
    recordJob('pdf', '2026-12-04');
    expect(isEnabled()).toBe(true);
    setEnabled(false);
    expect(isEnabled()).toBe(false);
    expect(getProgress().jobs).toBe(0);
    expect(recordJob('pdf', '2026-12-04').progress.jobs).toBe(0);
    setEnabled(true);
    expect(recordJob('pdf', '2026-12-04').progress.jobs).toBe(1);
  });
});
