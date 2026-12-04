/** Algorithm list and small helpers shared by the hash generator and checksum verifier (no wasm here). */

export type Algo = 'md5' | 'sha1' | 'sha256' | 'sha384' | 'sha512' | 'crc32';

export const ALGOS: { id: Algo; label: string; hexLen: number; cmd: string }[] = [
  { id: 'md5', label: 'MD5', hexLen: 32, cmd: 'md5sum' },
  { id: 'sha1', label: 'SHA-1', hexLen: 40, cmd: 'sha1sum' },
  { id: 'sha256', label: 'SHA-256', hexLen: 64, cmd: 'sha256sum' },
  { id: 'sha384', label: 'SHA-384', hexLen: 96, cmd: 'sha384sum' },
  { id: 'sha512', label: 'SHA-512', hexLen: 128, cmd: 'sha512sum' },
  { id: 'crc32', label: 'CRC32', hexLen: 8, cmd: 'crc32' },
];

export const algoLabel = (a: Algo) => ALGOS.find((x) => x.id === a)!.label;

export type Hashes = Partial<Record<Algo, string>>;

export interface FileHashes { name: string; size: number; hashes: Hashes }

/** GNU coreutils style lines ("hash  name"), grouped by algorithm, for a checksums file. */
export function checksumText(results: FileHashes[], algos: Algo[], upper = false): string {
  const out: string[] = [];
  for (const a of ALGOS.filter((x) => algos.includes(x.id))) {
    out.push(`# ${a.label}`);
    for (const r of results) {
      const v = r.hashes[a.id];
      if (v) out.push(`${upper ? v.toUpperCase() : v}  ${r.name}`);
    }
    out.push('');
  }
  return out.join('\n').trimEnd() + '\n';
}

/** "MD5: abc" lines for text hashes. */
export function hashesText(h: Hashes, algos: Algo[], upper = false): string {
  return ALGOS.filter((a) => algos.includes(a.id) && h[a.id]).map((a) => `${a.label}: ${upper ? h[a.id]!.toUpperCase() : h[a.id]}`).join('\n') + '\n';
}
