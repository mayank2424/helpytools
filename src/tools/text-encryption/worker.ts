import { expose } from '../../kit/worker-side';
import { encryptText, decryptText, PBKDF2_DEFAULT, ARGON2_DEFAULT, kdfLabel, FnencError } from './fnenc';

export type TextJob = { op: 'encrypt'; text: string; pass: string; kdf: 'pbkdf2' | 'argon2id' } | { op: 'decrypt'; text: string; pass: string };
export type TextOut = { text: string; label: string };

expose<TextJob, TextOut>(async (job) => {
  try {
    if (job.op === 'encrypt') {
      const p = job.kdf === 'argon2id' ? ARGON2_DEFAULT : PBKDF2_DEFAULT;
      return { text: await encryptText(job.text, job.pass, p), label: kdfLabel(p) };
    }
    const r = await decryptText(job.text, job.pass);
    return { text: r.text, label: kdfLabel(r.params) };
  } catch (e) {
    // Keep the message plain: only our own errors reach the page.
    if (e instanceof FnencError) throw new Error(e.message);
    throw new Error(`Encryption failed: ${e instanceof Error ? e.message : String(e)}`);
  }
});
