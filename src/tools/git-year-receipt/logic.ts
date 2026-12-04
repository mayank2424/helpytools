/** Read `git log --shortstat` output and add up a year. Pure, unit tested. */

export interface Commit { y: number; m: number; d: number; hour: number; subject: string; files: number; ins: number; del: number; merge: boolean }

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Date as the author wrote it (their local time): default git format, --date=iso or --date=iso-strict. */
export function parseGitDate(s: string): { y: number; m: number; d: number; hour: number } | null {
  let x = /(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):\d{2}/.exec(s);
  if (x) return { y: +x[1], m: +x[2], d: +x[3], hour: +x[4] };
  x = /^[A-Z][a-z]{2} ([A-Z][a-z]{2}) {1,2}(\d{1,2}) (\d{2}):\d{2}:\d{2} (\d{4})/.exec(s.trim());
  if (x && MONTHS.includes(x[1])) return { y: +x[4], m: MONTHS.indexOf(x[1]) + 1, d: +x[2], hour: +x[3] };
  return null;
}

const STAT = /(\d+) files? changed(?:, (\d+) insertions?\(\+\))?(?:, (\d+) deletions?\(-\))?/;

/** Parse the log. Throws a plain error when it does not look like git log output. */
export function parseLog(text: string): Commit[] {
  const parts = text.replace(/\r\n?/g, '\n').split(/^commit [0-9a-f]{7,64}.*$/m).slice(1);
  const out: Commit[] = [];
  for (const p of parts) {
    const lines = p.split('\n');
    const dateLine = lines.find((l) => /^(Date|AuthorDate):/.test(l));
    const when = dateLine ? parseGitDate(dateLine.replace(/^(Date|AuthorDate):\s*/, '')) : null;
    if (!when) continue;
    const merge = lines.some((l) => l.startsWith('Merge:'));
    const subject = (lines.find((l) => /^ {4}\S/.test(l)) || '').trim();
    const st = lines.map((l) => STAT.exec(l)).find(Boolean);
    out.push({ ...when, subject, merge, files: st ? +st[1] : 0, ins: st && st[2] ? +st[2] : 0, del: st && st[3] ? +st[3] : 0 });
  }
  if (!out.length) throw new Error('No commits found. Paste the output of git log --shortstat (each commit starts with a "commit" line and a "Date:" line).');
  return out;
}

const dayNum = (c: Pick<Commit, 'y' | 'm' | 'd'>) => Date.UTC(c.y, c.m - 1, c.d) / 86_400_000;
const top = (counts: number[]) => counts.reduce((best, n, i) => (n > counts[best] ? i : best), 0);

export interface YearStats {
  year: number; commits: number; merges: number; activeDays: number; files: number; ins: number; del: number;
  longestStreak: number; busiestDay: string; busiestMonth: string; busiestHour: number; weekend: number; lateNight: number;
  first: string; last: string; biggest: Commit | null; byMonth: number[];
}

/** Years present in the log, most commits first. */
export function yearsIn(commits: Commit[]): number[] {
  const n = new Map<number, number>();
  commits.forEach((c) => n.set(c.y, (n.get(c.y) || 0) + 1));
  return [...n.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]).map(([y]) => y);
}

export function yearStats(all: Commit[], year: number): YearStats {
  const cs = all.filter((c) => c.y === year);
  const work = cs.filter((c) => !c.merge);
  const days = [...new Set(cs.map(dayNum))].sort((a, b) => a - b);
  let longest = days.length ? 1 : 0, run = 1;
  for (let i = 1; i < days.length; i++) { run = days[i] === days[i - 1] + 1 ? run + 1 : 1; longest = Math.max(longest, run); }
  const byDay = [0, 0, 0, 0, 0, 0, 0], byMonth = Array(12).fill(0), byHour = Array(24).fill(0);
  let weekend = 0, lateNight = 0;
  for (const c of cs) {
    const wd = new Date(dayNum(c) * 86_400_000).getUTCDay();
    byDay[wd]++; byMonth[c.m - 1]++; byHour[c.hour]++;
    if (wd === 0 || wd === 6) weekend++;
    if (c.hour < 5) lateNight++;
  }
  const iso = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10);
  const biggest = work.reduce<Commit | null>((b, c) => (!b || c.ins + c.del > b.ins + b.del ? c : b), null);
  return {
    year, commits: cs.length, merges: cs.length - work.length, activeDays: days.length,
    files: work.reduce((n, c) => n + c.files, 0), ins: work.reduce((n, c) => n + c.ins, 0), del: work.reduce((n, c) => n + c.del, 0),
    longestStreak: longest, busiestDay: cs.length ? DAY_NAMES[top(byDay)] : '', busiestMonth: cs.length ? MONTH_NAMES[top(byMonth)] : '',
    busiestHour: top(byHour), weekend, lateNight, first: days.length ? iso(days[0]) : '', last: days.length ? iso(days[days.length - 1]) : '', biggest, byMonth,
  };
}

/** The command to copy, for one year of your own commits. */
export const gitCommand = (year: number) => `git log --shortstat --date=iso --author="$(git config user.email)" --since=${year}-01-01 --until=${year + 1}-01-01 > git-${year}.txt`;
