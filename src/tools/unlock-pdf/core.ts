/** MuPDF side of unlock-pdf (worker, and Node for tests). Removes encryption when the right password is given. */
import { msg, looksLikePdf } from '../merge-pdf/shared/errors';
import { judge, messages } from './logic';

type Mupdf = typeof import('mupdf');

export function unlock(m: Mupdf, bytes: Uint8Array, name: string, password: string): { bytes: Uint8Array; kind: 'open' | 'limits' } {
  if (!looksLikePdf(bytes)) throw new Error(msg.corrupt(name));
  let doc: InstanceType<Mupdf['PDFDocument']>;
  try { doc = new m.PDFDocument(bytes); } catch { throw new Error(msg.corrupt(name)); }
  try {
    const enc = doc.getMetaData('encryption') || 'None';
    if (enc === 'None') throw new Error(messages.notProtected(name));
    const kind = doc.needsPassword() ? 'open' : 'limits';
    const verdict = judge(kind, doc.authenticatePassword(password));
    if (verdict === 'wrong') throw new Error(messages.wrong);
    if (verdict === 'not-owner') throw new Error(messages.notOwner);
    if (doc.countPages() < 1) throw new Error(msg.corrupt(name));
    const out = doc.saveToBuffer('encrypt=none,garbage').asUint8Array().slice();
    const check = new m.PDFDocument(out);
    try { if (check.needsPassword() || (check.getMetaData('encryption') || 'None') !== 'None') throw new Error(`${name} could not be decrypted. Nothing was changed.`); }
    finally { check.destroy?.(); }
    return { bytes: out, kind };
  } finally { doc.destroy?.(); }
}
