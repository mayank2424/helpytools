import { describe, it, expect } from 'vitest';
import { load } from 'js-yaml';
import { validateSkill, splitFrontmatter, suggestName } from './logic';

const v = (text: string, extra: { dirName?: string; files?: { path: string; size: number }[] } = {}) => validateSkill({ text, ...extra }, (s) => load(s));
const GOOD = `---
name: processing-invoices
description: Extracts totals, dates and line items from invoice PDFs. Use when the user asks to read, check or summarise an invoice.
license: MIT
metadata:
  version: "1.0"
---
# Processing invoices

Run \`scripts/extract.py\` on the file, then read [the field guide](reference.md).
`;
const status = (r: ReturnType<typeof v>, id: string) => r.checks.find((c) => c.id === id)?.status;

describe('SKILL.md validator', () => {
  it('passes a good skill folder', () => {
    const r = v(GOOD, { dirName: 'processing-invoices', files: [{ path: 'SKILL.md', size: 300 }, { path: 'scripts/extract.py', size: 900 }, { path: 'reference.md', size: 100 }] });
    expect(r.failures).toBe(0);
    expect(r.warnings).toBe(0);
    expect(r.name).toBe('processing-invoices');
    expect(r.checks.find((c) => c.id === 'refs')).toMatchObject({ status: 'pass', items: ['reference.md', 'scripts/extract.py'] });
    expect(r.folderBytes).toBe(1300);
    expect(r.bodyLines).toBe(3);
  });

  it('flags every documented name rule', () => {
    const r = v('---\nname: My Claude--Skill-\ndescription: x\n---\nbody', { dirName: 'other' });
    expect(status(r, 'name-chars')).toBe('fail');
    expect(r.checks.find((c) => c.id === 'name-chars')!.detail).toBe('Not allowed: M space C S. Try "my-claude-skill".');
    expect(status(r, 'name-hyphens')).toBe('fail');
    expect(status(r, 'name-reserved')).toBe('fail');
    expect(status(r, 'name-dir')).toBe('fail');
    expect(status(v(`---\nname: ${'a'.repeat(65)}\ndescription: Reads files. Use when asked to read files from disk.\n---\nx`), 'name-length')).toBe('fail');
    expect(status(v(`---\nname: ${'a'.repeat(64)}\ndescription: Reads files. Use when asked to read files from disk.\n---\nx`), 'name-length')).toBe('pass');
  });

  it('checks the description limits and gives quality hints', () => {
    expect(status(v(`---\nname: a\ndescription: ${'w'.repeat(1025)}\n---\nx`), 'description-length')).toBe('fail');
    expect(status(v(`---\nname: a\ndescription: ${'w'.repeat(1024)}\n---\nx`), 'description-length')).toBe('pass');
    expect(status(v('---\nname: a\ndescription: Formats <b>code</b> when asked to tidy a file in the repo.\n---\nx'), 'description-xml')).toBe('fail');
    const hints = v('---\nname: a\ndescription: I can help with various things\n---\nx').checks.filter((c) => c.id.startsWith('hint-')).map((c) => c.id);
    expect(hints).toEqual(['hint-when', 'hint-person', 'hint-short', 'hint-vague']);
    expect(status(v('---\nname: a\n---\nx'), 'description')).toBe('fail');
  });

  it('reports missing frontmatter, broken YAML and wrong types', () => {
    expect(v('# Just markdown').checks[0]).toMatchObject({ id: 'frontmatter', status: 'fail' });
    expect(v('---\nname: [unclosed\n---\nx').checks[0]).toMatchObject({ id: 'yaml', status: 'fail' });
    expect(status(v('---\nname: 42\ndescription: ok\n---\nx'), 'name')).toBe('fail');
    expect(status(v('---\nname: a\ndescription: Reads files. Use when asked to read files.\nmetadata:\n  version: 1.0\n---\nx'), 'metadata')).toBe('fail');
  });

  it('finds missing referenced files when a folder is given', () => {
    const r = v(GOOD, { dirName: 'processing-invoices', files: [{ path: 'SKILL.md', size: 1 }] });
    expect(r.checks.find((c) => c.id === 'refs')).toMatchObject({ status: 'fail', items: ['reference.md', 'scripts/extract.py'] });
  });

  it('warns when the body is long and notes unknown fields', () => {
    const long = `---\nname: a\ndescription: Reads files. Use when asked to read files.\nmodel: opus\n---\n${'line\n'.repeat(501)}`;
    const r = v(long);
    expect(status(r, 'body-lines')).toBe('warn');
    expect(r.checks.find((c) => c.id === 'unknown-fields')!.label).toBe('Fields outside the spec: model');
  });

  it('splits frontmatter only at the very top', () => {
    expect(splitFrontmatter('\n---\nname: a\n---\n')).toBeNull();
    expect(splitFrontmatter('---\nname: a\n---\nbody')).toEqual({ yaml: 'name: a', body: 'body', bodyStartLine: 4 });
    expect(suggestName('  PDF Tools!! ')).toBe('pdf-tools');
  });
});
