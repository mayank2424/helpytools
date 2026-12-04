import type { ToolContext } from '../../kit/types';
import { h, field, input, select, checkbox, announce } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { makeFile, renameExt } from '../../kit/files';
import { formatBytes, plural } from '../../kit/format';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { openPdf, closePdf } from '../merge-pdf/shared/pdfjs';
import { mupdfGate, mupdfWasm, mupdfReady, MUPDF_NAME, MUPDF_MB } from '../merge-pdf/shared/mupdf';
import { permissionsValue, restricts, checkPasswords, randomPassword, limitList, type Allow, type Method } from './logic';
import type { Input } from './worker';

export function mount(root: HTMLElement, ctx: ToolContext) {
  const gate = mupdfGate();
  root.append(gate.el);
  const pw = () => input({ type: 'password', autocomplete: 'new-password', spellcheck: false, autocapitalize: 'off' });
  const openIn = pw(), confirmIn = pw(), ownerIn = pw();
  const show = checkbox('Show passwords', false, (v) => { for (const i of [openIn, confirmIn, ownerIn]) i.type = v ? 'text' : 'password'; });
  const allow = {
    print: checkbox('Allow printing', true),
    copy: checkbox('Allow copying text and images', true),
    edit: checkbox('Allow editing and changing pages', true),
    annotate: checkbox('Allow comments and form filling', true),
  };
  const current = (): Allow => ({ print: allow.print.input.checked, copy: allow.copy.input.checked, edit: allow.edit.input.checked, annotate: allow.annotate.input.checked });
  const ownerField = field('Permissions password (optional)', ownerIn, 'Needed to lift the limits later. Leave it empty to use a random one that nobody knows.');
  ownerField.hidden = true;
  for (const c of Object.values(allow)) c.input.addEventListener('change', () => { ownerField.hidden = !restricts(current()); });
  const method = select([{ value: 'aes-256', label: 'AES-256 (recommended)' }, { value: 'aes-128', label: 'AES-128 (for very old readers)' }], 'aes-256');

  const shell = pdfShell({
    root, ctx, multiple: true, dropLabel: 'Drop PDFs to protect', dropHint: 'One or many. They all get the same password. Nothing is uploaded.', actionLabel: 'Protect PDF',
    async onFiles(_f, added) { for (const f of added) await closePdf(await openPdf(f, f.name)); },
    validate() {
      if (!mupdfReady()) return `Download ${MUPDF_NAME} first with the button above (about ${MUPDF_MB} MB, once).`;
      return checkPasswords(openIn.value, confirmIn.value, ownerIn.value, restricts(current()));
    },
    async run(files, job) {
      const a = current();
      const limited = restricts(a);
      const randomOwner = limited && !ownerIn.value;
      const owner = limited ? (ownerIn.value || randomPassword(crypto.getRandomValues(new Uint8Array(24)))) : openIn.value;
      const inputs = await Promise.all(files.map(async (f) => ({ name: f.name, bytes: await f.arrayBuffer() })));
      const wasm = mupdfWasm();
      const out = await runJob<ArrayBuffer[]>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
        { wasm, files: inputs, method: method.value as Method, open: openIn.value, owner, permissions: permissionsValue(a) } satisfies Input,
        { signal: job.signal, onProgress: job.progress, transfer: [wasm, ...inputs.map((i) => i.bytes)] });
      const results = out.map((b, i) => makeFile(b, renameExt(files[i].name, 'pdf', '-protected'), 'application/pdf'));
      ctx.emitResult({ files: results, summary: `${plural(results.length, 'file')} protected. Keep the password somewhere safe: it cannot be recovered.` });
      ctx.statement({
        title: 'Protection statement',
        lines: [
          { label: 'Encryption', value: method.value === 'aes-256' ? 'AES-256' : 'AES-128' },
          { label: 'Open password', value: `${openIn.value.length} characters` },
          { label: 'Limits', value: limitList(a) },
          { label: 'Size out', value: formatBytes(results.reduce((n, r) => n + r.size, 0)) },
        ],
        total: { label: 'FILES', value: String(results.length) },
        note: `${randomOwner ? 'The permissions password is random and was not saved. ' : ''}${tookNote(job.elapsed())}`,
      });
      announce('PDF protected.');
    },
  });
  shell.options.append(
    h('div', { class: 'panel stack' },
      h('div', { class: 'grid-2' }, field('Password to open', openIn), field('Type it again', confirmIn)), show,
      h('div', { class: 'field' }, h('span', { class: 'label' }, 'What people can do after opening'), h('div', { class: 'stack', style: 'gap:6px' }, Object.values(allow))),
      ownerField, field('Encryption', method)),
    h('div', { class: 'notice' },
      h('p', { style: 'margin:0 0 6px' }, h('strong', null, 'The open password is real protection. '), 'The file is encrypted, and without the password nobody can read it.'),
      h('p', { style: 'margin:0' }, h('strong', null, 'Limits are a request, not a lock. '), 'Printing and copying limits are flags inside the file. Adobe Acrobat Reader follows them, but some apps and browsers ignore them, and anyone who can open the file can still take screenshots. Screen readers can always read the text.')),
  );
}
