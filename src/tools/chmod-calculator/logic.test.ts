import { describe as suite, it, expect } from 'vitest';
import { parseOctal, toOctal, toSymbolic, parseSymbolic, toChmodSymbolic, describe, bit } from './logic';

suite('chmod calculator', () => {
  it('octal to symbolic', () => {
    expect(toSymbolic(0o755)).toBe('rwxr-xr-x');
    expect(toSymbolic(0o644)).toBe('rw-r--r--');
    expect(toSymbolic(0o4755)).toBe('rwsr-xr-x');
    expect(toSymbolic(0o4644)).toBe('rwSr--r--');
    expect(toSymbolic(0o2775)).toBe('rwxrwsr-x');
    expect(toSymbolic(0o1777)).toBe('rwxrwxrwt');
    expect(toSymbolic(0o1776)).toBe('rwxrwxrwT');
    expect(toSymbolic(0)).toBe('---------');
  });
  it('parses both ways', () => {
    expect(parseOctal('755')).toBe(0o755);
    expect(parseOctal('0644')).toBe(0o644);
    expect(parseOctal('2775')).toBe(0o2775);
    expect(parseOctal('789')).toEqual({ error: 'An octal mode has 3 or 4 digits from 0 to 7, like 755 or 2775.' });
    expect(parseSymbolic('rwxr-xr-x')).toBe(0o755);
    expect(parseSymbolic('-rw-r--r--')).toBe(0o644);
    expect(parseSymbolic('drwxrwxrwt')).toBe(0o1777);
    expect(parseSymbolic('-rwsr-xr-x@')).toBe(0o4755);
    expect(parseSymbolic('rwx')).toEqual({ error: 'A symbolic mode has 9 characters like rwxr-xr-x (r, w, x or -, with s or t for special bits).' });
    expect(toOctal(0o755)).toBe('755');
    expect(toOctal(0o4755)).toBe('4755');
    expect(toOctal(0o7)).toBe('007');
  });
  it('round trips every mode', () => {
    for (let m = 0; m < 0o10000; m++) {
      expect(parseSymbolic(toSymbolic(m))).toBe(m);
      expect(parseOctal(toOctal(m))).toBe(m);
    }
  });
  it('chmod symbolic and descriptions', () => {
    expect(toChmodSymbolic(0o755)).toBe('u=rwx,g=rx,o=rx');
    expect(toChmodSymbolic(0o600)).toBe('u=rw,g=,o=');
    expect(toChmodSymbolic(0o3775)).toBe('u=rwx,g=rwxs,o=rxt');
    expect(describe(0o750)).toEqual(['Owner can read, write and execute.', 'Group can read and execute.', 'Others have no access.']);
    expect(describe(0o044)[0]).toBe('Owner has no access.');
    expect(bit(0, 0)).toBe(0o400);
    expect(bit(2, 2)).toBe(0o001);
  });
});
