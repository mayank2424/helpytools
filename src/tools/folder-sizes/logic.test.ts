import { describe, it, expect } from 'vitest';
import { TreeBuilder, findHeavy, rowsFor, countDirs, finalize, newDir } from './logic';

function sample() {
  const b = new TreeBuilder('projects');
  b.add('projects/app/node_modules/react/index.js', 4000);
  b.add('projects/app/node_modules/react/node_modules/x/a.js', 1000);
  b.add('projects/app/src/main.ts', 300);
  b.add('projects/app/package.json', 200);
  b.add('projects/api/.venv/lib/site.py', 2500);
  b.add('projects/api/target/debug/app', 6000);
  b.add('projects/notes.md', 50);
  return b.finish();
}

describe('folder sizes', () => {
  it('adds up sizes bottom up and sorts children', () => {
    const t = sample();
    expect(t.size).toBe(14050);
    expect(t.files).toBe(7);
    expect(t.children.map((c) => [c.name, c.size])).toEqual([['api', 8500], ['app', 5500]]);
    expect(t.own).toBe(50);
    expect(countDirs(t)).toBe(11);
  });

  it('lists outermost rebuildable folders, biggest first', () => {
    expect(findHeavy(sample())).toEqual([
      { path: 'api/target', name: 'target', size: 6000, files: 1 },
      { path: 'app/node_modules', name: 'node_modules', size: 5000, files: 2 },
      { path: 'api/.venv', name: '.venv', size: 2500, files: 1 },
    ]);
  });

  it('builds rows with shares and a files-here row', () => {
    const app = sample().children[1];
    expect(rowsFor(app).map((r) => [r.name, r.kind, r.heavy, Math.round(r.share * 100)])).toEqual([
      ['node_modules', 'dir', true, 91], ['src', 'dir', false, 5], ['1 file in this folder', 'files', false, 4]]);
  });

  it('cuts long child lists into a "smaller folders" row', () => {
    const r = newDir('r');
    for (let i = 0; i < 5; i++) { const c = newDir(`d${i}`); c.own = (i + 1) * 10; c.ownFiles = 1; r.children.push(c); }
    finalize(r, 3);
    expect(r.children.map((c) => c.name)).toEqual(['d4', 'd3', 'd2']);
    expect(r.more).toEqual({ count: 2, size: 30 });
    expect(rowsFor(r).at(-1)).toMatchObject({ name: '2 smaller folders', size: 30, kind: 'more' });
  });

  it('handles a single file without the root prefix', () => {
    const b = new TreeBuilder('x'); b.add('only.txt', 7);
    expect(b.finish()).toMatchObject({ size: 7, files: 1, children: [] });
  });
});
