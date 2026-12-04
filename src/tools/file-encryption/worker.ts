/// <reference lib="webworker" />
/** Streams a file through AES-256-GCM in 1 MiB chunks (HelpyTools format v1, see ../text-encryption/fnenc.ts). */
import { expose } from '../../kit/worker-side';
import {
  deriveKey, randomBytes, seal, open, writeFileHeader, readFileHeader, segmentIv, parseMeta, sealedSize,
  PBKDF2_DEFAULT, ARGON2_DEFAULT, CHUNK, FILE_HEADER, TAG, FnencError, kdfLabel,
} from '../text-encryption/fnenc';
import { encryptedName } from './logic';

export type FileJob = { op: 'encrypt'; file: File; pass: string; kdf: 'pbkdf2' | 'argon2id' } | { op: 'decrypt'; file: File; pass: string };
export type FileOut = { blob: Blob; name: string; type: string; label: string };

const bytesOf = async (b: Blob) => new Uint8Array(await b.arrayBuffer());

expose<FileJob, FileOut>(async (job, progress) => {
  try {
    return job.op === 'encrypt' ? await encrypt(job, progress) : await decrypt(job, progress);
  } catch (e) {
    if (e instanceof FnencError) throw new Error(e.message);
    if (e instanceof DOMException && e.name === 'NotReadableError') throw new Error(`${job.file.name} could not be read. It may have been moved or changed while it was being read.`);
    throw e;
  }
});

async function encrypt(job: Extract<FileJob, { op: 'encrypt' }>, progress: (p: number, l?: string) => void): Promise<FileOut> {
  const p = job.kdf === 'argon2id' ? ARGON2_DEFAULT : PBKDF2_DEFAULT;
  const f = job.file;
  const salt = randomBytes(16); const prefix = randomBytes(8);
  const header = writeFileHeader(p, salt, CHUNK, prefix);
  progress(0, 'Deriving the key');
  const key = await deriveKey(job.pass, p, salt);
  const meta = await seal(key, segmentIv(prefix, 0), header, new TextEncoder().encode(JSON.stringify({ name: f.name, type: f.type, size: f.size })));
  const len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, meta.length, false);
  const parts: BlobPart[] = [header as BlobPart, len as BlobPart, meta as BlobPart];
  for (let at = 0, n = 1; at < f.size; at += CHUNK, n++) {
    parts.push(await seal(key, segmentIv(prefix, n), header, await bytesOf(f.slice(at, at + CHUNK))) as BlobPart);
    progress(Math.min(1, (at + CHUNK) / f.size), 'Encrypting');
  }
  return { blob: new Blob(parts, { type: 'application/octet-stream' }), name: encryptedName(f.name), type: 'application/octet-stream', label: kdfLabel(p) };
}

async function decrypt(job: Extract<FileJob, { op: 'decrypt' }>, progress: (p: number, l?: string) => void): Promise<FileOut> {
  const f = job.file;
  const head = await bytesOf(f.slice(0, FILE_HEADER + 4));
  const { params, salt, chunk, prefix } = readFileHeader(head);
  const header = head.subarray(0, FILE_HEADER);
  const metaLen = new DataView(head.buffer).getUint32(FILE_HEADER, false);
  if (metaLen > 65_536 || f.size < FILE_HEADER + 4 + metaLen) throw new FnencError('TRUNCATED', `${f.name} is cut short, so it cannot be decrypted.`);
  progress(0, 'Deriving the key');
  const key = await deriveKey(job.pass, params, salt);
  const meta = parseMeta(await open(key, segmentIv(prefix, 0), header, await bytesOf(f.slice(FILE_HEADER + 4, FILE_HEADER + 4 + metaLen))));
  if (f.size !== sealedSize(meta.size, chunk, metaLen)) throw new FnencError('TRUNCATED', `${f.name} is incomplete or has extra bytes, so it cannot be trusted. Download the .fnenc file again.`);
  const parts: BlobPart[] = [];
  let at = FILE_HEADER + 4 + metaLen;
  for (let i = 0, n = 1; i < meta.size; i += chunk, n++) {
    const l = Math.min(chunk, meta.size - i) + TAG;
    parts.push(await open(key, segmentIv(prefix, n), header, await bytesOf(f.slice(at, at + l))) as BlobPart);
    at += l;
    progress(Math.min(1, (i + chunk) / meta.size), 'Decrypting');
  }
  return { blob: new Blob(parts, { type: meta.type || 'application/octet-stream' }), name: meta.name, type: meta.type, label: kdfLabel(params) };
}
