/** Pure helpers for unlock-pdf: what MuPDF's authentication result means. */

export type LockKind = 'open' | 'limits';

/**
 * MuPDF authenticatePassword returns a bit mask: 0 wrong, 1 no password needed, 2 open (user) password,
 * 4 permissions (owner) password. Decide whether this password may remove the protection.
 */
export function judge(kind: LockKind, auth: number): 'ok' | 'wrong' | 'not-owner' {
  if (auth === 0) return 'wrong';
  if (kind === 'open') return auth & (2 | 4) ? 'ok' : 'wrong';
  return auth & 4 ? 'ok' : 'not-owner';
}

export const messages = {
  wrong: 'That password is not right for this PDF. Check it and try again (passwords are case sensitive).',
  notOwner: 'That is not the permissions password. This PDF opens without a password, so removing its limits needs the separate permissions (owner) password.',
  notProtected: (name: string) => `${name} has no password and no limits, so there is nothing to remove.`,
  empty: 'Type the password first.',
};
