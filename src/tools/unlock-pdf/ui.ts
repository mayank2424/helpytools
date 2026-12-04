import type { ToolContext } from '../../kit/types';
import { h, field, input, checkbox, announce } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { makeFile, renameExt } from '../../kit/files';
import { formatBytes } from '../../kit/format';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { openPdf, closePdf } from '../merge-pdf/shared/pdfjs';
import { PdfError } from '../merge-pdf/shared/errors';
import { mupdfGate, mupdfWasm, mupdfReady, MUPDF_NAME, MUPDF_MB } from '../merge-pdf/shared/mupdf';
import { messages, type LockKind } from './logic';
import type { Input, Output } from './worker';

export function mount(root: HTMLElement, ctx: ToolContext) {
  const gate = mupdfGate();
  root.append(gate.el);
  let kind: LockKind = 'open';
  const pwIn = input({ type: 'password', autocomplete: 'off', spellcheck: false, autocapitalize: 'off' });
  const pwField = field('Password to open the PDF', pwIn);
  const show = checkbox('Show password', false, (v) => { pwIn.type = v ? 'text' : 'password'; });
  const status = h('p', { class: 'notice', style: 'margin:0' });
  pwIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); void shell.runNow(); } });

  const shell = pdfShell({
    root, ctx, multiple: false, dropLabel: 'Drop a password-protected PDF', dropHint: 'You need its password. Nothing is uploaded.', actionLabel: 'Unlock PDF',
    async onFiles(files) {
      const f = files[0];
      if (!f) return;
      try {
        const d = await openPdf(f, f.name);
        const perms = await d.getPermissions().catch(() => null);
        await closePdf(d);
        if (!perms) throw new Error(messages.notProtected(f.name));
        kind = 'limits';
      } catch (e) {
        if (!(e instanceof PdfError && e.kind === 'password')) throw e;
        kind = 'open';
      }
      pwField.querySelector('label')!.textContent = kind === 'open' ? 'Password to open the PDF' : 'Permissions (owner) password';
      status.textContent = kind === 'open'
        ? `${f.name} needs a password to open. Type it to save a copy without one.`
        : `${f.name} opens without a password but limits printing, copying or editing. Type its permissions password to save a copy without the limits.`;
      pwIn.value = '';
      queueMicrotask(() => pwIn.focus());
    },
    validate() {
      if (!mupdfReady()) return `Download ${MUPDF_NAME} first with the button above (about ${MUPDF_MB} MB, once).`;
      return pwIn.value ? null : messages.empty;
    },
    async run(files, job) {
      const f = files[0];
      const bytes = await f.arrayBuffer();
      const wasm = mupdfWasm();
      job.busy('Checking the password');
      const r = await runJob<Output>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
        { wasm, name: f.name, bytes, password: pwIn.value } satisfies Input, { signal: job.signal, transfer: [wasm, bytes] });
      const file = makeFile(r.bytes, renameExt(f.name, 'pdf', '-unlocked'), 'application/pdf');
      ctx.emitResult({ files: [file], summary: r.kind === 'open' ? 'Password removed. The copy opens without one.' : 'Limits removed. The copy can be printed, copied and edited.' });
      ctx.statement({ title: 'Unlock statement', lines: [{ label: 'File', value: f.name.slice(0, 26) }, { label: 'Removed', value: r.kind === 'open' ? 'open password and limits' : 'permission limits' }, { label: 'Size', value: formatBytes(file.size) }], total: { label: 'STATUS', value: 'UNLOCKED' }, note: tookNote(job.elapsed()) });
      announce('PDF unlocked.');
    },
  });
  shell.options.append(h('div', { class: 'panel stack' }, status, pwField, show,
    h('p', { class: 'muted', style: 'font-size:14px;margin:0' }, 'This only works with the right password. HelpyTools does not guess or crack passwords.')));
}
