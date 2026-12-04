import type { ToolContext } from '../../kit/types';
import { h, button, select, field, debounce, announce } from '../../kit/dom';
import { baseName, extOf } from '../../kit/files';
import { css, textInput, textOutput } from '../json-formatter/devkit';
import { convert, detect, FORMATS, type Fmt } from './logic';

const EXAMPLE = `# Service config
name: checkout
port: 8080
debug: false
owners:
  - asha@example.com
  - li@example.com
database:
  host: db.internal
  pool: 10
  ssl: true
`;

const CSS = `.jc-status { font: 400 13px/1.4 var(--mono); color: var(--muted); }`;

/** PRESET keys: `from` (auto or a FORMATS value), `to` (a FORMATS value). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  const isFmt = (v: unknown): v is Fmt => FORMATS.some((f) => f.value === v);
  let from: Fmt | 'auto' = isFmt(ctx.preset.from) ? ctx.preset.from : 'auto';
  let to: Fmt = isFmt(ctx.preset.to) ? ctx.preset.to : 'json';
  if (from === to) from = 'auto';
  let indent = 2;
  let fileBase = 'converted';
  let seq = 0;

  const fmtOpts = FORMATS.map((f) => ({ value: f.value, label: f.label }));
  const fromSel = select([{ value: 'auto', label: 'Detect for me' }, ...fmtOpts], from, (v) => { from = v as Fmt | 'auto'; run(); });
  const toSel = select(fmtOpts, to, (v) => { to = v as Fmt; run(); });
  const indentSel = select([{ value: '2', label: '2 spaces' }, { value: '4', label: '4 spaces' }], '2', (v) => { indent = Number(v); run(); });
  const swap = button('Swap', () => {
    const src = from === 'auto' ? detect(input.area.value) : from;
    if (out.get()) input.area.value = out.get();
    from = to; to = src;
    fromSel.value = from; toSel.value = to;
    run();
  }, 'ghost', { class: 'btn--sm', 'aria-label': 'Swap input and output formats' });

  const input = textInput('Input', {
    rows: 16,
    placeholder: 'Paste JSON, YAML, TOML or XML here, or press Try an example.',
    example: () => EXAMPLE,
    onInput: () => schedule(),
    openFile: {
      accept: ['.json', '.yaml', '.yml', '.toml', '.xml', 'application/json', 'application/yaml', 'application/toml', 'application/xml', 'text/xml'],
      onError: (m) => ctx.error(m),
      onFile: (f) => fromFile(f),
    },
  });
  const outFmt = () => FORMATS.find((f) => f.value === to)!;
  const out = textOutput('Result', { rows: 16, filename: () => `${fileBase}.${outFmt().ext}`, mime: outFmt().mime, placeholder: 'The converted result appears here.' });
  const status = h('p', { class: 'jc-status', id: 'jc-status' }, 'Waiting for input.');
  const notes = h('div', { class: 'notice', hidden: true });

  root.append(
    css('json-converter', CSS),
    h('div', { class: 'toolbar' }, field('From', fromSel), swap, field('To', toSel), field('Indent', indentSel)),
    h('div', { class: 'split' }, input.el, h('div', { class: 'stack' }, out.el, notes)),
    status,
  );

  function fromFile(f: File) {
    fileBase = baseName(f.name);
    const m: Record<string, Fmt> = { json: 'json', yaml: 'yaml', yml: 'yaml', toml: 'toml', xml: 'xml' };
    const e = m[extOf(f.name)];
    if (e) { from = e; fromSel.value = from; if (to === from) { to = from === 'json' ? 'yaml' : 'json'; toSel.value = to; } }
  }

  const schedule = debounce(() => run(), 200);

  async function run() {
    const text = input.area.value;
    const my = ++seq;
    if (!text.trim()) { out.set(''); notes.hidden = true; ctx.error(null); status.textContent = 'Waiting for input.'; return; }
    const src = from === 'auto' ? detect(text) : from;
    const srcLabel = FORMATS.find((f) => f.value === src)!.label;
    try {
      const r = await convert(text, src, to, indent);
      if (my !== seq) return;
      out.set(r.text);
      ctx.error(null);
      notes.hidden = !r.notes.length;
      notes.textContent = r.notes.join(' ');
      status.textContent = `${from === 'auto' ? 'Detected' : 'Read as'} ${srcLabel}, converted to ${outFmt().label}.`;
      announce(`Converted to ${outFmt().label}`);
    } catch (e) {
      if (my !== seq) return;
      out.set(''); notes.hidden = true;
      status.textContent = `${from === 'auto' ? 'Detected' : 'Read as'} ${srcLabel}.`;
      ctx.error(e instanceof Error ? e.message : String(e));
    }
  }

  const first = ctx.initialFiles[0];
  if (first) {
    fromFile(first);
    first.text().then((t) => { input.area.value = t; run(); }).catch(() => ctx.error(`Could not read ${first.name}.`));
  }
}
