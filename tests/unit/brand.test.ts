import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { SITE } from '../../src/data/site';

const ROOT = process.cwd();
const SCAN = ['src', 'public', 'worker', 'astro.config.mjs', 'package.json', 'wrangler.jsonc', 'README.md'];
const SKIP_DIRS = new Set(['node_modules', 'engines', 'fonts']);
const TEXT = /\.(ts|astro|mjs|js|json|jsonc|css|md|html|txt|webmanifest|sql|svg|xml)$|\/install$/;
// Test files keep their own sample data (fixtures were generated with the old name and are not user-facing).
const isTest = (p: string) => /\.test\.ts$/.test(p);

function walk(p: string, out: string[]) {
  const s = statSync(p);
  if (s.isDirectory()) { for (const e of readdirSync(p)) if (!SKIP_DIRS.has(e)) walk(join(p, e), out); }
  else if (TEXT.test(p) && !isTest(p)) out.push(p);
}

describe('brand', () => {
  it('SITE holds the name and an https url', () => {
    expect(SITE.name).toBe('HelpyTools');
    expect(SITE.url).toMatch(/^https:\/\/[a-z0-9.-]+$/);
    expect(SITE.host).toBe(new URL(SITE.url).host);
  });

  it('no file the site ships still uses an old name', () => {
    const files: string[] = [];
    for (const s of SCAN) walk(join(ROOT, s), files);
    const hits = files.filter((f) => /fnrow|toolgenie|handykit/i.test(readFileSync(f, 'utf8'))).map((f) => relative(ROOT, f));
    expect(hits).toEqual([]);
  });
});
