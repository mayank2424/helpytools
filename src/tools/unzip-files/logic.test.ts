import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { zipSync, strToU8 } from 'fflate';
import { listZip, baseOf, dirOf, safePath, methodName, supportedMethod } from './logic';

const FIX = join(process.cwd(), 'tests', 'fixtures', 'everyday');

describe('zip listing', () => {
  it('lists names, sizes, folders and dates', () => {
    const zip = zipSync({ 'a.txt': strToU8('hello'), 'dir/': new Uint8Array(0), 'dir/b.bin': [new Uint8Array(1000), { level: 9 }] }, { mtime: new Date(2026, 0, 2, 3, 4, 6) });
    const e = listZip(zip);
    expect(e.map((x) => [x.name, x.size, x.dir, x.encrypted, x.method])).toEqual([['a.txt', 5, false, false, 8], ['dir/', 0, true, false, 8], ['dir/b.bin', 1000, false, false, 8]]);
    expect(e[2].compressedSize).toBeLessThan(1000);
    expect(e[0].modified?.getFullYear()).toBe(2026);
    expect(e[0].modified?.getSeconds()).toBe(6);
  });
  it('reads the fixture with nested folders', () => {
    const e = listZip(new Uint8Array(readFileSync(join(FIX, 'sample.zip'))));
    expect(e.map((x) => x.name)).toEqual(['hello.txt', 'docs/', 'docs/readme.md', 'docs/nested/deep.txt']);
    expect(e.find((x) => x.name === 'docs/nested/deep.txt')?.size).toBe(25);
  });
  it('spots password protected entries', () => {
    const e = listZip(new Uint8Array(readFileSync(join(FIX, 'locked.zip'))));
    expect(e).toHaveLength(1);
    expect(e[0]).toMatchObject({ name: 'hello.txt', encrypted: true, size: 12 });
  });
  it('rejects files that are not zips', () => {
    expect(() => listZip(new Uint8Array(readFileSync(join(FIX, 'corrupt.zip'))))).toThrow('not a zip');
    expect(() => listZip(new Uint8Array(10))).toThrow();
  });
  it('splits and cleans paths', () => {
    expect(baseOf('docs/nested/deep.txt')).toBe('deep.txt');
    expect(dirOf('docs/nested/deep.txt')).toBe('docs/nested/');
    expect(dirOf('top.txt')).toBe('');
    expect(safePath('../../etc/passwd')).toBe('etc/passwd');
    expect(safePath('/abs\\win\\x.txt')).toBe('abs/win/x.txt');
    expect(methodName(12)).toBe('bzip2');
    expect(supportedMethod(8)).toBe(true);
    expect(supportedMethod(14)).toBe(false);
  });
});
