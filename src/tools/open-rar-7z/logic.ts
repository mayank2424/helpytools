/** Helpers for the archive opener. No DOM. */

export interface Listed { path: string; name: string; size: number }

/** Flatten libarchive's nested { name: File | { ... } } tree into path/file pairs. */
export function flatten(tree: Record<string, unknown>, prefix = ''): { path: string; file: File }[] {
  const out: { path: string; file: File }[] = [];
  for (const [k, v] of Object.entries(tree)) {
    if (!v) continue;
    if (typeof File !== 'undefined' && v instanceof File) out.push({ path: `${prefix}${k}`, file: v });
    else if (typeof v === 'object') out.push(...flatten(v as Record<string, unknown>, `${prefix}${k}/`));
  }
  return out;
}

/** Name of the archive format from the file name, for messages. */
export function formatLabel(name: string): string {
  const n = name.toLowerCase();
  if (/\.(tar\.gz|tgz)$/.test(n)) return 'TAR.GZ';
  if (/\.(tar\.bz2|tbz2?)$/.test(n)) return 'TAR.BZ2';
  if (/\.(tar\.xz|txz)$/.test(n)) return 'TAR.XZ';
  const ext = n.slice(n.lastIndexOf('.') + 1);
  return ({ cbr: 'RAR', cb7: '7z', cbz: 'ZIP', '7z': '7z' } as Record<string, string>)[ext] || ext.toUpperCase();
}

/** Safe relative path: no leading slash or "..". */
export const safePath = (p: string) => p.replace(/\\/g, '/').split('/').filter((s) => s && s !== '.' && s !== '..').join('/');

/** Sort entries folder by folder, then by name, like a file manager. */
export function sortListed(list: Listed[]): Listed[] {
  return [...list].sort((a, b) => (a.path === b.path ? a.name.localeCompare(b.name) : a.path.localeCompare(b.path)));
}

/** Rejects after `ms` so a stuck engine can never leave the page waiting forever. */
export function withTimeout<T>(p: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(message)), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

/**
 * Does the file start like an archive libarchive reads? Checked first so random or mislabelled files get a
 * plain message instead of reaching the engine.
 */
export function looksLikeArchive(b: Uint8Array): boolean {
  const at = (o: number, sig: number[]) => o + sig.length <= b.length && sig.every((v, i) => b[o + i] === v);
  const str = (o: number, s: string) => at(o, Array.from(s, (c) => c.charCodeAt(0)));
  return str(0, 'Rar!\x1a\x07') // RAR 4 and 5
    || at(0, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]) // 7z
    || at(0, [0x50, 0x4b, 0x03, 0x04]) || at(0, [0x50, 0x4b, 0x05, 0x06]) // zip
    || at(0, [0x1f, 0x8b]) // gzip
    || (str(0, 'BZh') && b[3] >= 0x31 && b[3] <= 0x39) // bzip2
    || at(0, [0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00]) // xz
    || at(0, [0x28, 0xb5, 0x2f, 0xfd]) // zstd
    || str(257, 'ustar') // tar
    || str(0, '070701') || str(0, '070707') || at(0, [0xc7, 0x71]) // cpio
    || str(0, 'MSCF') // cab
    || str(0x8001, 'CD001'); // iso
}
