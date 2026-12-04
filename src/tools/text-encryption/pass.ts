/** Passphrase fields shared by the text and file encryption tools (kit only, tiny). */
import { h, input, field, checkbox, select } from '../../kit/dom';

export function passFields(opts: { confirm: boolean }) {
  const pass = input({ type: 'password', autocomplete: 'new-password', spellcheck: 'false', autocapitalize: 'off' });
  const again = input({ type: 'password', autocomplete: 'new-password', spellcheck: 'false', autocapitalize: 'off' });
  const show = checkbox('Show passphrase', false, (v) => { pass.type = v ? 'text' : 'password'; again.type = v ? 'text' : 'password'; });
  const againField = field('Passphrase again', again);
  againField.hidden = !opts.confirm;
  const kdf = select([
    { value: 'pbkdf2', label: 'PBKDF2-SHA-256, 600,000 iterations (fast everywhere)' },
    { value: 'argon2id', label: 'Argon2id, 64 MiB, 3 passes (harder to brute force)' },
  ], 'pbkdf2');
  const kdfField = field('Key derivation', kdf, 'Both are strong. Argon2id needs 64 MiB of memory per guess, which makes graphics card attacks much slower.');
  const el = h('div', { class: 'grid-2' }, field('Passphrase', pass), againField);
  return {
    el, show, kdfField, pass, again, kdf,
    setConfirm(on: boolean) { againField.hidden = !on; kdfField.hidden = !on; },
    /** Returns an error message, or null when the passphrase is usable. */
    check(confirming: boolean): string | null {
      if (!pass.value) return 'Enter a passphrase.';
      if (confirming && pass.value !== again.value) return 'The two passphrases do not match.';
      return null;
    },
  };
}
