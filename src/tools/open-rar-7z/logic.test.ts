import { describe, it, expect } from 'vitest';
import { flatten, formatLabel, safePath, sortListed, withTimeout } from './logic';

describe('archive helpers', () => {
  it('flattens the nested file tree', () => {
    const a = new File(['a'], 'a.txt'); const b = new File(['bb'], 'deep.txt');
    expect(flatten({ 'a.txt': a, docs: { nested: { 'deep.txt': b } }, empty: null }).map((x) => [x.path, x.file.size])).toEqual([['a.txt', 1], ['docs/nested/deep.txt', 2]]);
  });
  it('names formats', () => {
    expect(formatLabel('x.tar.gz')).toBe('TAR.GZ');
    expect(formatLabel('x.TGZ')).toBe('TAR.GZ');
    expect(formatLabel('x.rar')).toBe('RAR');
    expect(formatLabel('comic.cbr')).toBe('RAR');
    expect(formatLabel('x.7z')).toBe('7z');
    expect(formatLabel('x.tar.xz')).toBe('TAR.XZ');
  });
  it('keeps paths safe and sorted', () => {
    expect(safePath('../a/./b.txt')).toBe('a/b.txt');
    expect(sortListed([{ path: 'docs/', name: 'b', size: 1 }, { path: '', name: 'z', size: 1 }, { path: 'docs/', name: 'a', size: 1 }]).map((x) => x.path + x.name)).toEqual(['z', 'docs/a', 'docs/b']);
  });
  it('times out a stuck promise', async () => {
    await expect(withTimeout(new Promise(() => undefined), 10, 'stuck')).rejects.toThrow('stuck');
    await expect(withTimeout(Promise.resolve(3), 10, 'stuck')).resolves.toBe(3);
  });
});

describe('archive signatures', () => {
  const pad = (sig: number[], at = 0) => { const b = new Uint8Array(Math.max(64, at + sig.length + 4)); b.set(sig, at); return b; };
  const s = (t: string) => Array.from(t, (c) => c.charCodeAt(0));
  it('recognises archives and rejects other files', async () => {
    const { looksLikeArchive } = await import('./logic');
    expect(looksLikeArchive(pad([...s('Rar!'), 0x1a, 0x07, 0x00]))).toBe(true);
    expect(looksLikeArchive(pad([...s('Rar!'), 0x1a, 0x07, 0x01, 0x00]))).toBe(true);
    expect(looksLikeArchive(pad([0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]))).toBe(true);
    expect(looksLikeArchive(pad([0x1f, 0x8b, 8]))).toBe(true);
    expect(looksLikeArchive(pad(s('ustar'), 257))).toBe(true);
    expect(looksLikeArchive(pad(s('BZh9')))).toBe(true);
    expect(looksLikeArchive(pad([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
    expect(looksLikeArchive(new Uint8Array(0))).toBe(false);
  });
});
