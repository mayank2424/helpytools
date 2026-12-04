/** Pure helpers for protect-pdf: permission bits, password checks and MuPDF save options. */

export interface Allow { print: boolean; copy: boolean; edit: boolean; annotate: boolean }
export type Method = 'aes-256' | 'aes-128';

/** Every permission bit off, reserved bits set (PDF P value for revision 3 and later). */
export const P_NONE = -3904;
/** Bits per choice (PDF 32000-1, table 22). Accessibility (512) always stays on so screen readers keep working. */
export const BITS = { print: 4 | 2048, edit: 8 | 1024, copy: 16, annotate: 32 | 256, accessibility: 512 } as const;

export function permissionsValue(a: Allow): number {
  let p = P_NONE | BITS.accessibility;
  if (a.print) p |= BITS.print;
  if (a.edit) p |= BITS.edit;
  if (a.copy) p |= BITS.copy;
  if (a.annotate) p |= BITS.annotate;
  return p | 0;
}

export const restricts = (a: Allow) => !(a.print && a.copy && a.edit && a.annotate);

/** A plain sentence when the passwords cannot be used, else null. */
export function checkPasswords(open: string, confirm: string, owner: string, restricted: boolean): string | null {
  if (!open) return 'Type a password to open the PDF.';
  if (open !== confirm) return 'The two passwords do not match. Type the same password in both boxes.';
  if (open.includes(',') || owner.includes(',')) return 'Passwords cannot contain a comma here. Choose one without commas.';
  if (open.length > 127 || owner.length > 127) return 'Passwords can be at most 127 characters long.';
  if (restricted && owner && owner === open) return 'The permissions password must be different from the open password, or anyone who can open the file could lift the limits.';
  return null;
}

/** A random 24-character password from the given random bytes (letters and digits, no look-alikes). */
export function randomPassword(bytes: Uint8Array): string {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < 24; i++) s += abc[bytes[i % bytes.length] % abc.length];
  return s;
}

export function encryptOptions(o: { method: Method; open: string; owner: string; permissions: number }): string {
  return `encrypt=${o.method},user-password=${o.open},owner-password=${o.owner},permissions=${o.permissions},garbage`;
}

/** Names of the limits for the statement, e.g. "printing, copying". */
export function limitList(a: Allow): string {
  const off = [!a.print && 'printing', !a.copy && 'copying', !a.edit && 'editing', !a.annotate && 'comments and forms'].filter(Boolean);
  return off.length ? off.join(', ') : 'none';
}
