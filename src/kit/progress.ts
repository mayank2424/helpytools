/**
 * The game layer: jobs done, a level, a daily streak, a stamp for every category you have used, and a few
 * badges. Counted in this browser only, never sent anywhere, and switched off with one click (which also
 * forgets everything counted so far).
 */
const KEY = 'helpytools:progress';
const OFF = 'helpytools:progress-off';
const EVENT = 'helpytools:progress';
const ALL_CATS = 12;

export interface Progress { jobs: number; level: number; nextAt: number; streak: number; lastDay: string; cats: string[]; badges: string[] }
export type Badge = 'first-job' | 'five-categories' | 'all-categories' | 'ten-jobs' | 'fifty-jobs' | 'seven-day-streak';

export const BADGES: Record<Badge, string> = {
  'first-job': 'First job done',
  'ten-jobs': 'Ten jobs done',
  'fifty-jobs': 'Fifty jobs done',
  'five-categories': 'Five sections explored',
  'all-categories': 'Every section explored',
  'seven-day-streak': 'Seven days in a row',
};

const levelFor = (jobs: number) => Math.floor(Math.sqrt(jobs / 3)) + 1;
const nextFor = (level: number) => 3 * level * level;
const ID = /^[a-z]{2,16}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function blank(): Progress { return { jobs: 0, level: 1, nextAt: nextFor(1), streak: 0, lastDay: '', cats: [], badges: [] }; }

export function getProgress(): Progress {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!v || typeof v !== 'object') return blank();
    const jobs = Number.isInteger(v.jobs) && v.jobs > 0 ? Math.min(v.jobs, 1e6) : 0;
    const level = levelFor(jobs);
    const strs = (a: unknown) => (Array.isArray(a) ? [...new Set(a.filter((s): s is string => typeof s === 'string' && ID.test(s.replace(/-/g, ''))))] : []);
    return {
      jobs, level, nextAt: nextFor(level),
      streak: Number.isInteger(v.streak) && v.streak > 0 ? v.streak : 0,
      lastDay: typeof v.lastDay === 'string' && DAY.test(v.lastDay) ? v.lastDay : '',
      cats: strs(v.cats), badges: strs(v.badges).filter((b) => b in BADGES),
    };
  } catch { return blank(); }
}

export function isEnabled(): boolean {
  try { return localStorage.getItem(OFF) !== '1'; } catch { return true; }
}

export function setEnabled(on: boolean): void {
  try {
    if (on) localStorage.removeItem(OFF);
    else { localStorage.setItem(OFF, '1'); localStorage.removeItem(KEY); }
  } catch { /* storage blocked */ }
  window.dispatchEvent(new CustomEvent(EVENT));
}

const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayAfter = (day: string) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };

/** Count one finished job. Returns the new state, whether it was a level up, and badges earned just now. */
export function recordJob(category: string, today = localDay()): { progress: Progress; levelUp: boolean; newBadges: string[] } {
  const before = getProgress();
  if (!isEnabled()) return { progress: before, levelUp: false, newBadges: [] };
  const jobs = before.jobs + 1;
  const streak = before.lastDay === today ? Math.max(1, before.streak) : before.lastDay && dayAfter(before.lastDay) === today ? before.streak + 1 : 1;
  const cats = before.cats.includes(category) || !ID.test(category) ? before.cats : [...before.cats, category];
  const earned: Badge[] = [];
  const want = (b: Badge, ok: boolean) => { if (ok && !before.badges.includes(b)) earned.push(b); };
  want('first-job', jobs >= 1);
  want('ten-jobs', jobs >= 10);
  want('fifty-jobs', jobs >= 50);
  want('five-categories', cats.length >= 5);
  want('all-categories', cats.length >= ALL_CATS);
  want('seven-day-streak', streak >= 7);
  const level = levelFor(jobs);
  const progress: Progress = { jobs, level, nextAt: nextFor(level), streak, lastDay: today, cats, badges: [...before.badges, ...earned] };
  try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch { /* storage blocked */ }
  window.dispatchEvent(new CustomEvent(EVENT));
  return { progress, levelUp: level > before.level, newBadges: earned };
}

export function onProgressChange(fn: () => void): () => void {
  window.addEventListener(EVENT, fn);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY || e.key === OFF) fn(); };
  window.addEventListener('storage', onStorage);
  return () => { window.removeEventListener(EVENT, fn); window.removeEventListener('storage', onStorage); };
}
