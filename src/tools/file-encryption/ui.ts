import type { ToolContext } from '../../kit/types';
import { h, button, dropZone, fileList, progress, announce } from '../../kit/dom';
import { runJob, isAbort } from '../../kit/job';
import { formatBytes } from '../../kit/format';
import { passFields } from '../text-encryption/pass';
import type { FileJob, FileOut } from './worker';
import { isFnencHead, modeFor } from './logic';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let files: File[] = [];
  let mode: 'encrypt' | 'decrypt' | null = null;
  let ctrl: AbortController | null = null;
  const pf = passFields({ confirm: true });
  const listSlot = h('div');
  const modeLine = h('p', { class: 'muted', role: 'status' });
  const prog = progress();
  const go = button('Encrypt', () => run(), '', { disabled: true });
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  const settings = h('div', { class: 'panel stack', hidden: true }, pf.el, pf.show, pf.kdfField);

  const drop = dropZone({
    multiple: true, label: 'Drop files to encrypt, or a .fnenc file to decrypt',
    hint: 'Any type and size. Nothing is uploaded.',
    onFiles: (f) => add(f),
  });

  async function add(f: File[]) {
    ctx.error(null); ctx.reset();
    files = [...files, ...f];
    await paint();
  }

  async function paint() {
    listSlot.replaceChildren(files.length ? fileList(files, (i) => { files.splice(i, 1); paint(); }) : '');
    const heads = await Promise.all(files.map(async (f) => isFnencHead(new Uint8Array(await f.slice(0, 4).arrayBuffer()))));
    const m = modeFor(heads);
    mode = m === 'mixed' ? null : m;
    if (m === 'mixed') ctx.error('Drop either .fnenc files to decrypt or other files to encrypt, not both at once. Remove one kind from the list.');
    settings.hidden = !mode;
    pf.setConfirm(mode === 'encrypt');
    go.textContent = mode === 'decrypt' ? 'Decrypt' : 'Encrypt';
    go.disabled = !mode;
    modeLine.textContent = mode === 'decrypt' ? `${files.length === 1 ? 'This is an encrypted .fnenc file' : 'These are encrypted .fnenc files'}. Enter the passphrase to unlock.`
      : mode === 'encrypt' ? `${files.length === 1 ? 'The file' : `${files.length} files`} will be encrypted, each to its own .fnenc file.` : '';
  }

  async function run() {
    if (!mode) return;
    ctx.error(null); ctx.reset();
    const bad = pf.check(mode === 'encrypt');
    if (bad) { ctx.error(bad); return; }
    ctrl = new AbortController(); cancel.hidden = false; go.disabled = true;
    const t0 = performance.now();
    const outs: File[] = [];
    const lines: { label: string; value: string }[] = [];
    let label = '';
    try {
      for (const [i, f] of files.entries()) {
        const job: FileJob = mode === 'encrypt' ? { op: 'encrypt', file: f, pass: pf.pass.value, kdf: pf.kdf.value as 'pbkdf2' | 'argon2id' } : { op: 'decrypt', file: f, pass: pf.pass.value };
        let r: FileOut;
        try {
          r = await runJob<FileOut>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), job, {
            signal: ctrl.signal,
            onProgress: (p, l) => prog.set((i + p) / files.length, `${l || 'Working'}: ${f.name}`),
          });
        } catch (e) {
          if (isAbort(e)) throw e;
          throw new Error(files.length > 1 ? `${f.name}: ${e instanceof Error ? e.message : String(e)}` : (e instanceof Error ? e.message : String(e)));
        }
        outs.push(new File([r.blob], r.name, { type: r.type || 'application/octet-stream' }));
        lines.push({ label: `${f.name} to ${r.name}`, value: `${formatBytes(f.size)} to ${formatBytes(r.blob.size)}` });
        label = r.label;
      }
      const verb = mode === 'encrypt' ? 'Encrypted' : 'Decrypted';
      ctx.emitResult({ files: outs, summary: `${verb} ${outs.length} ${outs.length === 1 ? 'file' : 'files'} with AES-256-GCM.` });
      ctx.statement({ title: `${verb} files`, lines: [...lines, { label: 'Key derivation', value: label }],
        total: { label: 'FILES', value: String(outs.length) }, note: `Took ${((performance.now() - t0) / 1000).toFixed(1)} s on this device. Nothing was uploaded.` });
      announce(`${verb} ${outs.length} ${outs.length === 1 ? 'file' : 'files'}.`);
    } catch (e) {
      if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e));
    } finally { prog.hide(); cancel.hidden = true; go.disabled = !mode; ctrl = null; }
  }

  root.append(drop, listSlot, modeLine, settings, h('div', { class: 'row' }, go, cancel), prog.el);
  if (ctx.initialFiles.length) add([...ctx.initialFiles]);
}
