/** Pure helpers for the file encryption page. The format itself lives in ../text-encryption/fnenc.ts. */
import { MAGIC } from '../text-encryption/fnenc';

/** True when the first bytes are the FNEC magic of a HelpyTools encrypted file. */
export const isFnencHead = (b: Uint8Array) => b.length >= 4 && MAGIC.every((x, i) => b[i] === x);

export type Mode = 'encrypt' | 'decrypt' | 'mixed' | null;

/** Decide what to do with a list of dropped files from whether each one starts with the FNEC magic. */
export function modeFor(isEncrypted: boolean[]): Mode {
  if (!isEncrypted.length) return null;
  const n = isEncrypted.filter(Boolean).length;
  return n === isEncrypted.length ? 'decrypt' : n === 0 ? 'encrypt' : 'mixed';
}

/** Output name when encrypting: the full original name plus .fnenc, so the type stays visible. */
export const encryptedName = (name: string) => `${name}.fnenc`;
