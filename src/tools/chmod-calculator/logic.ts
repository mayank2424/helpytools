/** Unix permission modes: octal, symbolic (ls -l style) and chmod's u=,g=,o= form. */

export const CLASSES = ['owner', 'group', 'others'] as const;
export const PERMS = ['read', 'write', 'execute'] as const;
export const SETUID = 0o4000, SETGID = 0o2000, STICKY = 0o1000;

/** Bit for a class and permission, e.g. owner read = 0o400. */
export const bit = (cls: number, perm: number) => 1 << ((2 - cls) * 3 + (2 - perm));

export function parseOctal(s: string): number | { error: string } {
  const t = s.trim().replace(/^0o/i, '');
  if (!/^[0-7]{3,4}$/.test(t)) return { error: 'An octal mode has 3 or 4 digits from 0 to 7, like 755 or 2775.' };
  return parseInt(t, 8);
}

export const toOctal = (m: number) => (m & 0o7000 ? m.toString(8).padStart(4, '0') : (m & 0o777).toString(8).padStart(3, '0'));

export function toSymbolic(m: number): string {
  let s = '';
  for (let c = 0; c < 3; c++) {
    s += m & bit(c, 0) ? 'r' : '-';
    s += m & bit(c, 1) ? 'w' : '-';
    const x = !!(m & bit(c, 2));
    const special = c === 0 ? m & SETUID : c === 1 ? m & SETGID : m & STICKY;
    const ch = c === 2 ? 't' : 's';
    s += special ? (x ? ch : ch.toUpperCase()) : x ? 'x' : '-';
  }
  return s;
}

/** Accepts rwxr-xr-x, or the 10 character ls -l form (-rwxr-xr-x, drwxrwsr-t). */
export function parseSymbolic(input: string): number | { error: string } {
  let s = input.trim();
  if (s.length === 10 || (s.length === 11 && /[.+@]$/.test(s))) s = s.slice(1, 10);
  if (!/^[r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-]$/.test(s)) return { error: 'A symbolic mode has 9 characters like rwxr-xr-x (r, w, x or -, with s or t for special bits).' };
  let m = 0;
  for (let c = 0; c < 3; c++) {
    const t = s.slice(c * 3, c * 3 + 3);
    if (t[0] === 'r') m |= bit(c, 0);
    if (t[1] === 'w') m |= bit(c, 1);
    if (/[xst]/.test(t[2])) m |= bit(c, 2);
    if (/[sStT]/.test(t[2])) m |= c === 0 ? SETUID : c === 1 ? SETGID : STICKY;
  }
  return m;
}

/** chmod's symbolic form, e.g. u=rwx,g=rx,o=rx (with s and t for special bits). */
export function toChmodSymbolic(m: number): string {
  const part = (c: number, who: string) => {
    let p = '';
    if (m & bit(c, 0)) p += 'r';
    if (m & bit(c, 1)) p += 'w';
    if (m & bit(c, 2)) p += 'x';
    if (c === 0 && m & SETUID) p += 's';
    if (c === 1 && m & SETGID) p += 's';
    if (c === 2 && m & STICKY) p += 't';
    return `${who}=${p}`;
  };
  return [part(0, 'u'), part(1, 'g'), part(2, 'o')].join(',');
}

const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

export function describe(m: number): string[] {
  const who = ['Owner', 'Group', 'Others'];
  const lines = who.map((w, c) => {
    const can = (['read', 'write', 'execute'] as const).filter((_, p) => m & bit(c, p));
    return can.length ? `${w} can ${list([...can])}.` : `${w} have no access.`.replace('Owner have', 'Owner has');
  });
  if (m & SETUID) lines.push(`Setuid: the file runs with its owner's permissions${m & bit(0, 2) ? '' : ' (but owner execute is off, shown as a capital S, so it has no effect)'}.`);
  if (m & SETGID) lines.push('Setgid: a program runs with the group\'s permissions; on a directory, new files inherit its group.');
  if (m & STICKY) lines.push('Sticky bit: in a directory, only a file\'s owner can delete or rename it (like /tmp).');
  return lines;
}
