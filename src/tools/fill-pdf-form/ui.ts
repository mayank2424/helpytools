import type { ToolContext } from '../../kit/types';
import { h, field, input, textarea, select, checkbox, id, announce } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { makeFile, renameExt } from '../../kit/files';
import { plural, formatBytes } from '../../kit/format';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { fieldLabel, changedValues, type FieldInfo } from './logic';

const worker = () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });

export function mount(root: HTMLElement, ctx: ToolContext) {
  let fields: FieldInfo[] = [];
  const getters = new Map<string, () => FieldInfo['value']>();
  const list = h('div', { class: 'pdfx-fields' });
  const note = h('p', { class: 'muted', style: 'font-size:14px', 'aria-live': 'polite' });
  const flatten = checkbox('Flatten the form (answers can no longer be edited)');

  function control(f: FieldInfo): HTMLElement {
    const label = `${fieldLabel(f.name)}${f.readOnly ? ' (read only)' : ''}`;
    if (f.kind === 'text') {
      const c = f.multiline ? textarea({ rows: 3, style: 'min-height:88px;font-family:var(--sans)' }) : input({ autocomplete: 'off' });
      c.value = String(f.value || '');
      if (f.maxLength) c.setAttribute('maxlength', String(f.maxLength));
      c.dataset.field = f.name; c.disabled = !!f.readOnly;
      getters.set(f.name, () => c.value);
      return field(label, c, f.maxLength ? `Up to ${f.maxLength} characters.` : undefined);
    }
    if (f.kind === 'checkbox') {
      const c = checkbox(label, !!f.value);
      c.input.dataset.field = f.name; c.input.disabled = !!f.readOnly;
      getters.set(f.name, () => c.input.checked);
      return h('div', { class: 'field' }, c);
    }
    if (f.kind === 'radio') {
      const group = id('rg');
      const radios = (f.options || []).map((o) => {
        const r = h('input', { type: 'radio', name: group, value: o, disabled: !!f.readOnly }) as HTMLInputElement;
        r.checked = f.value === o;
        return { r, el: h('label', { class: 'check' }, r, h('span', null, o)) };
      });
      getters.set(f.name, () => radios.find((x) => x.r.checked)?.r.value || '');
      return h('fieldset', { class: 'field', style: 'border:0;padding:0;margin:0', 'data-field': f.name },
        h('legend', { class: 'label', style: 'padding:0;margin-bottom:6px' }, label), h('div', { class: 'pdfx-radio' }, radios.map((x) => x.el)));
    }
    const opts = (f.options || []).map((o) => ({ value: o, label: o }));
    if (f.kind === 'dropdown') {
      const s = select([{ value: '', label: 'Not chosen' }, ...opts], String(f.value || ''));
      s.dataset.field = f.name; s.disabled = !!f.readOnly;
      getters.set(f.name, () => s.value);
      return field(label, s);
    }
    const s = select(opts);
    s.multiple = !!f.multiple; s.size = Math.min(5, opts.length);
    s.style.backgroundImage = 'none';
    for (const o of Array.from(s.options)) o.selected = (f.value as string[]).includes(o.value);
    s.dataset.field = f.name; s.disabled = !!f.readOnly;
    getters.set(f.name, () => Array.from(s.selectedOptions).map((o) => o.value));
    return field(label, s);
  }

  const shell = pdfShell({
    root, ctx, multiple: false, dropLabel: 'Drop a PDF form', actionLabel: 'Save filled PDF',
    async onFiles(files) {
      fields = []; getters.clear(); list.replaceChildren(); note.textContent = '';
      if (!files[0]) return;
      const bytes = await files[0].arrayBuffer();
      const r = await runJob<{ fields: FieldInfo[]; xfa: boolean }>(worker, { op: 'read', bytes, name: files[0].name }, { transfer: [bytes] });
      fields = r.fields;
      if (!fields.length) {
        note.textContent = '';
        throw new Error(r.xfa ? `${files[0].name} is an XFA form, which this tool cannot fill. Try opening it in Adobe Acrobat Reader.` : `${files[0].name} has no fillable form fields. To write on it, use Sign PDF to place text or a signature.`);
      }
      list.append(...fields.map(control));
      note.textContent = `${plural(fields.length, 'field')} found.${r.xfa ? ' This form also has XFA data, which is left as it was.' : ''}`;
      announce(note.textContent);
    },
    async run(files, job) {
      const f = files[0];
      const current: Record<string, FieldInfo['value']> = {};
      for (const [k, g] of getters) current[k] = g();
      const values = changedValues(fields, current);
      const bytes = await f.arrayBuffer();
      const out = await runJob<ArrayBuffer>(worker, { op: 'fill', bytes, name: f.name, values, flatten: flatten.input.checked }, { signal: job.signal, onProgress: job.progress, transfer: [bytes] });
      const file = makeFile(out, renameExt(f.name, 'pdf', flatten.input.checked ? '-filled-flat' : '-filled'), 'application/pdf');
      const n = Object.keys(values).length;
      ctx.emitResult({ files: [file], summary: `Filled ${plural(n, 'field')}${flatten.input.checked ? ' and flattened the form' : ''}.` });
      ctx.statement({ title: 'Form statement', lines: [{ label: 'File', value: f.name }, { label: 'Fields in form', value: String(fields.length) }, { label: 'Fields changed', value: String(n) }, { label: 'Flattened', value: flatten.input.checked ? 'yes' : 'no' }, { label: 'Size', value: formatBytes(file.size) }], total: { label: 'FILLED', value: String(n) }, note: tookNote(job.elapsed()) });
    },
  });
  shell.options.append(h('div', { class: 'panel stack' }, note, list, flatten));
}
