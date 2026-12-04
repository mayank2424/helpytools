/** Hashing with hash-wasm (its wasm is inlined in the JS, so nothing is fetched). Used by the worker and for text. */
import { createMD5, createSHA1, createSHA256, createSHA384, createSHA512, createCRC32, type IHasher } from 'hash-wasm';
import type { Algo, Hashes, FileHashes } from './algos';

export async function makeHasher(a: Algo): Promise<IHasher> {
  switch (a) {
    case 'md5': return createMD5();
    case 'sha1': return createSHA1();
    case 'sha256': return createSHA256();
    case 'sha384': return createSHA384();
    case 'sha512': return createSHA512();
    case 'crc32': return createCRC32();
  }
}

/** Hash a string as UTF-8 with every chosen algorithm. */
export async function hashText(text: string, algos: Algo[]): Promise<Hashes> {
  const bytes = new TextEncoder().encode(text);
  const out: Hashes = {};
  for (const a of algos) {
    const h = await makeHasher(a);
    h.init(); h.update(bytes);
    out[a] = h.digest('hex');
  }
  return out;
}

export const CHUNK = 4 * 1024 * 1024;

/** Stream blobs through all chosen hashers in one pass. onProgress gets bytes done over total bytes. */
export async function hashBlobs(files: { name: string; blob: Blob }[], algos: Algo[], onProgress?: (p: number, label: string) => void): Promise<FileHashes[]> {
  const total = files.reduce((n, f) => n + f.blob.size, 0) || 1;
  let done = 0;
  const results: FileHashes[] = [];
  for (const f of files) {
    const hashers = await Promise.all(algos.map(async (a) => { const h = await makeHasher(a); h.init(); return h; }));
    for (let off = 0; off < f.blob.size; off += CHUNK) {
      const buf = new Uint8Array(await f.blob.slice(off, off + CHUNK).arrayBuffer());
      for (const h of hashers) h.update(buf);
      done += buf.length;
      onProgress?.(done / total, `Hashing ${f.name}`);
    }
    const hashes: Hashes = {};
    algos.forEach((a, i) => { hashes[a] = hashers[i].digest('hex'); });
    results.push({ name: f.name, size: f.blob.size, hashes });
  }
  onProgress?.(1, 'Done');
  return results;
}
