import { describe, it, expect } from 'vitest';
import { parseGitignore, isIgnored, planFiles, renderTree, pack, fenceFor, globToRe } from './logic';

describe('gitignore', () => {
  const rules = parseGitignore('# comment\nnode_modules\n/dist\n*.log\n!keep.log\nbuild/\ndocs/**/*.tmp\nsecret?.txt\n');
  it('matches names at any depth', () => {
    expect(isIgnored(rules, 'node_modules/a/b.js')).toBe(true);
    expect(isIgnored(rules, 'pkg/node_modules/x.js')).toBe(true);
    expect(isIgnored(rules, 'app.log')).toBe(true);
    expect(isIgnored(rules, 'src/deep/app.log')).toBe(true);
  });
  it('anchors leading slash patterns', () => {
    expect(isIgnored(rules, 'dist/a.js')).toBe(true);
    expect(isIgnored(rules, 'src/dist/a.js')).toBe(false);
  });
  it('handles negation, folders only, ** and ?', () => {
    expect(isIgnored(rules, 'keep.log')).toBe(false);
    expect(isIgnored(rules, 'build/out.js')).toBe(true);
    expect(isIgnored(rules, 'build')).toBe(false);
    expect(isIgnored(rules, 'docs/a/b/c.tmp')).toBe(true);
    expect(isIgnored(rules, 'docs/c.tmp')).toBe(true);
    expect(isIgnored(rules, 'secret1.txt')).toBe(true);
    expect(isIgnored(rules, 'secret12.txt')).toBe(false);
  });
  it('scopes nested .gitignore files to their folder', () => {
    const p = planFiles([{ path: 'a/x.gen.ts', size: 1 }, { path: 'b/x.gen.ts', size: 1 }], { a: '*.gen.ts' }, { gitignore: true, lockfiles: true, maxBytes: 0, extra: '' });
    expect(p.include).toEqual(['b/x.gen.ts']);
  });
  it('converts globs', () => {
    expect(globToRe('a/**/b')).toBe('a/(?:.*/)?b');
    expect(globToRe('*.[ch]')).toBe('[^/]*\\.[ch]');
  });
});

describe('planFiles', () => {
  it('skips lockfiles, binaries, big files and always-skipped folders', () => {
    const p = planFiles([
      { path: 'src/index.ts', size: 100 }, { path: 'package-lock.json', size: 10 }, { path: 'logo.png', size: 10 },
      { path: '.git/HEAD', size: 10 }, { path: 'big.txt', size: 5000 }, { path: 'app.log', size: 5 }, { path: 'notes.md', size: 5 },
    ], { '': '*.log' }, { gitignore: true, lockfiles: true, maxBytes: 1000, extra: 'notes.md' });
    expect(p.include).toEqual(['src/index.ts']);
    expect(Object.fromEntries(p.skipped.map((s) => [s.path, s.reason]))).toEqual({
      '.git/HEAD': 'always skipped', 'app.log': '.gitignore', 'big.txt': 'too large', 'logo.png': 'binary', 'notes.md': 'your ignore rules', 'package-lock.json': 'lockfile',
    });
  });
});

describe('output', () => {
  it('renders a tree', () => {
    expect(renderTree(['b.txt', 'src/a.ts', 'src/lib/c.ts'], 'proj')).toBe('proj/\n├── src/\n│   ├── lib/\n│   │   └── c.ts\n│   └── a.ts\n└── b.txt');
  });
  it('picks a longer fence when the file has backticks', () => {
    expect(fenceFor('no ticks')).toBe('```');
    expect(fenceFor('has ```js fence')).toBe('````');
  });
  it('packs Markdown and XML', () => {
    const files = [{ path: 'a.ts', text: 'let a = 1;\n', tokens: 5 }];
    expect(pack('p', files, 'markdown', { tree: false, tokenLabel: 'tokens' })).toBe('# p\n\n## Files\n\n### a.ts (5 tokens)\n\n```ts\nlet a = 1;\n```\n');
    expect(pack('p', files, 'xml', { tree: true, tokenLabel: 'tokens' })).toBe('<project name="p">\n<file_tree>\np/\n└── a.ts\n</file_tree>\n<files>\n<file path="a.ts" tokens="5">\nlet a = 1;\n</file>\n</files>\n</project>\n');
  });
});
