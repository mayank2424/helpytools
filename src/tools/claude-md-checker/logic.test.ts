import { describe, it, expect } from 'vitest';
import { lint, referencedPaths, missingCheckCommand, normalise } from './logic';
import { EXAMPLE } from './example';

const ids = (t: string) => lint(t).findings.map((f) => f.id);

describe('CLAUDE.md checker', () => {
  it('finds the planted problems in the example', () => {
    const r = lint(EXAMPLE);
    expect(r.stats).toMatchObject({ lines: 23, headings: 6 });
    const byId = Object.fromEntries(r.findings.map((f) => [f.id.replace(/-\d+(-\d+)?$/, ''), f]));
    expect(byId.dup.lines).toEqual([6, 21]);
    expect(byId.contra.lines).toEqual([10, 11]);
    expect(byId['empty-section'].lines).toEqual([14]);
    expect(byId.vague.items).toEqual(['"best practices": - Write clean code and follow best practices.', '"as needed": - Keep functions short and focused as needed.']);
    expect(byId['personal-paths'].lines).toEqual([18]);
    expect(byId.todo.lines).toEqual([22]);
    expect(r.paths).toEqual(['docs/architecture.md', 'docs/api-rules.md', 'src/routes/orders.ts']);
    expect(r.findings[0].severity).not.toBe('info');
  });

  it('flags an empty file and secrets as problems', () => {
    expect(lint('  \n')).toMatchObject({ findings: [{ id: 'empty', severity: 'problem' }] });
    expect(lint('# X\nUse key sk-ant-REDACTEDREDACTEDREDACTED for the API.').findings[0]).toMatchObject({ id: 'secret', severity: 'problem', lines: [2] });
  });

  it('flags long files and very long lines', () => {
    const long = `# Big\n${Array.from({ length: 320 }, (_, i) => `- Rule number ${i} about module ${i}.`).join('\n')}`;
    expect(ids(long)).toContain('long');
    expect(ids(`# A\n${'word '.repeat(100)}`)).toContain('long-lines');
  });

  it('ignores code blocks and does not flag a tidy file', () => {
    const tidy = '# App\n\n## Commands\n- Build: `npm run build`\n- Test: `npm test`\n\n```sh\nnever use this\nalways use this\n```\n';
    expect(lint(tidy).findings).toEqual([]);
  });

  it('notices an unclosed fence and skipped heading levels', () => {
    expect(ids('# A\n#### B\ntext\n```\ncode')).toEqual(expect.arrayContaining(['fence', 'skip']));
  });

  it('builds a missing-files check command', () => {
    expect(missingCheckCommand(['docs/a.md', '~/.claude/x.md'])).toBe('for f in "docs/a.md" "$HOME/.claude/x.md"; do [ -e "$f" ] || echo "missing: $f"; done');
    expect(referencedPaths('[site](https://x.com) [a](#top) `npm test` `a/b.ts`')).toEqual(['a/b.ts']);
    expect(normalise('- **Always** use `pnpm`.')).toBe('always use pnpm');
  });
});
