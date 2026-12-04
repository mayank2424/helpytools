import { describe, it, expect } from 'vitest';
import { parseLog, parseGitDate, yearStats, yearsIn, gitCommand } from './logic';

const LOG = `commit 1111111111111111111111111111111111111111
Author: Sam <sam@example.com>
Date:   2026-03-02 23:10:00 +0530

    Add the export button

 3 files changed, 120 insertions(+), 4 deletions(-)

commit 2222222222222222222222222222222222222222
Merge: 1111111 3333333
Author: Sam <sam@example.com>
Date:   2026-03-03 10:00:00 +0530

    Merge branch 'feature'

commit 4444444444444444444444444444444444444444
Author: Sam <sam@example.com>
Date:   Wed Mar 4 02:15:09 2026 +0100

    Fix typo

 1 file changed, 1 insertion(+)

commit 5555555555555555555555555555555555555555
Author: Sam <sam@example.com>
Date:   Sat Mar 7 11:00:00 2026 +0000

    Remove old code

 2 files changed, 40 deletions(-)

commit 6666666666666666666666666666666666666666
Author: Sam <sam@example.com>
Date:   2025-12-31T09:00:00+00:00

    Last of the year
`;

describe('git year', () => {
  it('reads default, iso and strict iso dates as written', () => {
    expect(parseGitDate('Wed Mar  4 02:15:09 2026 +0100')).toEqual({ y: 2026, m: 3, d: 4, hour: 2 });
    expect(parseGitDate('2026-03-02 23:10:00 +0530')).toEqual({ y: 2026, m: 3, d: 2, hour: 23 });
    expect(parseGitDate('2025-12-31T09:00:00+00:00')).toEqual({ y: 2025, m: 12, d: 31, hour: 9 });
    expect(parseGitDate('yesterday')).toBeNull();
  });
  it('parses commits, merges and short stats', () => {
    const c = parseLog(LOG);
    expect(c).toHaveLength(5);
    expect(c[0]).toMatchObject({ subject: 'Add the export button', files: 3, ins: 120, del: 4, merge: false });
    expect(c[1]).toMatchObject({ merge: true, files: 0 });
    expect(c[2]).toMatchObject({ files: 1, ins: 1, del: 0 });
    expect(c[3]).toMatchObject({ files: 2, ins: 0, del: 40 });
  });
  it('adds up a year', () => {
    const c = parseLog(LOG);
    expect(yearsIn(c)).toEqual([2026, 2025]);
    const s = yearStats(c, 2026);
    expect(s).toMatchObject({ commits: 4, merges: 1, activeDays: 4, files: 6, ins: 121, del: 44, longestStreak: 3, busiestMonth: 'March', weekend: 1, lateNight: 1, first: '2026-03-02', last: '2026-03-07' });
    expect(s.biggest?.subject).toBe('Add the export button');
  });
  it('rejects text that is not a git log', () => {
    expect(() => parseLog('hello')).toThrow(/No commits found/);
  });
  it('builds the command for a year', () => {
    expect(gitCommand(2026)).toBe('git log --shortstat --date=iso --author="$(git config user.email)" --since=2026-01-01 --until=2027-01-01 > git-2026.txt');
  });
});
