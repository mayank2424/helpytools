import { describe, it, expect } from 'vitest';
import { cleanPath, uniquePaths, archiveName, alreadyCompressed, levelLabel } from './logic';

describe('zip naming', () => {
  it('cleans paths', () => {
    expect(cleanPath('/a/../b/./c.txt')).toBe('a/b/c.txt');
    expect(cleanPath('folder\\sub\\x.png')).toBe('folder/sub/x.png');
    expect(cleanPath('')).toBe('file');
  });
  it('keeps paths unique, case-insensitively', () => {
    expect(uniquePaths(['a.txt', 'A.txt', 'a.txt', 'docs/a.txt', 'README'])).toEqual(['a.txt', 'A (2).txt', 'a (3).txt', 'docs/a.txt', 'README']);
    expect(uniquePaths(['x/y.tar.gz', 'x/y.tar.gz'])).toEqual(['x/y.tar.gz', 'x/y.tar (2).gz']);
  });
  it('makes a safe archive name', () => {
    expect(archiveName('My photos')).toBe('My photos.zip');
    expect(archiveName('report.zip')).toBe('report.zip');
    expect(archiveName('a/b:c')).toBe('a-b-c.zip');
    expect(archiveName('   ')).toBe('archive.zip');
    expect(archiveName('...')).toBe('archive.zip');
  });
  it('knows which files are already compressed', () => {
    expect(alreadyCompressed('IMG_1.JPG')).toBe(true);
    expect(alreadyCompressed('movie.mp4')).toBe(true);
    expect(alreadyCompressed('notes.txt')).toBe(false);
    expect(levelLabel(0)).toBe('0 (store only)');
    expect(levelLabel(4)).toBe('4');
  });
});
