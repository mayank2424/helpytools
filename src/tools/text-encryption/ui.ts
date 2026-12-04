import type { ToolContext } from '../../kit/types';
import { h, button, segmented, progress, announce } from '../../kit/dom';
import { runJob, isAbort } from '../../kit/job';
import { css, textInput, textOutput } from '../json-formatter/devkit';
import { passFields } from './pass';
import type { TextJob, TextOut } from './worker';

const CSS = `
.te-meta { font: 400 13px/1.5 var(--mono); color: var(--muted); margin: 0; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let mode: 'encrypt' | 'decrypt' = 'encrypt';
  const pf = passFields({ confirm: true });
  const src = textInput('Text to encrypt', { rows: 8, placeholder: 'Type or paste the text to protect.', onInput: () => { out.set(''); info.textContent = ''; } });
  src.area.setAttribute('autocomplete', 'off');
  const out = textOutput('Encrypted text', { rows: 6, filename: () => (mode === 'encrypt' ? 'encrypted.txt' : 'decrypted.txt'), placeholder: 'The result appears here.' });
  const info = h('p', { class: 'te-meta', role: 'status' });
  const prog = progress();
  const go = button('Encrypt', () => run());

  const seg = segmented('Mode', [{ value: 'encrypt', label: 'Encrypt' }, { value: 'decrypt', label: 'Decrypt' }], mode, (v) => {
    mode = v as typeof mode;
    go.textContent = mode === 'encrypt' ? 'Encrypt' : 'Decrypt';
    (src.el.querySelector('label') as HTMLLabelElement).textContent = mode === 'encrypt' ? 'Text to encrypt' : 'Encrypted text';
    src.area.placeholder = mode === 'encrypt' ? 'Type or paste the text to protect.' : 'Paste the encrypted text (it starts with Rk5FQw).';
    (out.el.querySelector('label') as HTMLLabelElement).textContent = mode === 'encrypt' ? 'Encrypted text' : 'Decrypted text';
    pf.setConfirm(mode === 'encrypt');
    out.set(''); info.textContent = ''; ctx.error(null);
  });

  async function run() {
    ctx.error(null); out.set(''); info.textContent = '';
    const text = src.area.value;
    if (!text.trim()) { ctx.error(mode === 'encrypt' ? 'Type or paste some text to encrypt.' : 'Paste the encrypted text to decrypt.'); return; }
    const bad = pf.check(mode === 'encrypt');
    if (bad) { ctx.error(bad); return; }
    const job: TextJob = mode === 'encrypt'
      ? { op: 'encrypt', text, pass: pf.pass.value, kdf: pf.kdf.value as 'pbkdf2' | 'argon2id' }
      : { op: 'decrypt', text, pass: pf.pass.value };
    go.disabled = true; prog.busy(mode === 'encrypt' ? 'Deriving the key and encrypting' : 'Deriving the key and decrypting');
    try {
      const r = await runJob<TextOut>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), job);
      out.set(r.text);
      info.textContent = `${mode === 'encrypt' ? 'Encrypted' : 'Decrypted'} with AES-256-GCM. Key from ${r.label}.`;
      announce(mode === 'encrypt' ? 'Encrypted. Copy the result.' : 'Decrypted.');
    } catch (e) {
      if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e));
    } finally { prog.hide(); go.disabled = false; }
  }

  root.append(css('text-encryption', CSS),
    h('div', { class: 'field' }, h('span', { class: 'label' }, 'Mode'), seg),
    src.el,
    h('div', { class: 'panel stack' }, pf.el, pf.show, pf.kdfField),
    h('div', { class: 'row' }, go), prog.el, info, out.el);
}
