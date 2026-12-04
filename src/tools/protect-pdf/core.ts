/** MuPDF side of protect-pdf (worker, and Node for tests). */
import { openMupdf } from '../merge-pdf/shared/mupdf-worker';
import { encryptOptions, type Method } from './logic';

type Mupdf = typeof import('mupdf');

export function protect(m: Mupdf, bytes: Uint8Array, name: string, o: { method: Method; open: string; owner: string; permissions: number }): Uint8Array {
  const doc = openMupdf(m, bytes, name);
  let out: Uint8Array;
  try { out = doc.saveToBuffer(encryptOptions(o)).asUint8Array().slice(); }
  finally { doc.destroy?.(); }
  // Read it back: it must ask for the password and accept it.
  const check = new m.PDFDocument(out);
  try {
    if (!check.needsPassword() || !check.authenticatePassword(o.open)) throw new Error(`${name} could not be encrypted. Nothing was changed.`);
  } finally { check.destroy?.(); }
  return out;
}
