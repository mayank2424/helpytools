import type { ToolContext } from '../../kit/types';
import { h, input, checkbox, segmented, field, debounce, announce } from '../../kit/dom';
import { baseName } from '../../kit/files';
import { css, textInput, textOutput } from '../json-formatter/devkit';
import { jsonParse } from '../json-converter/logic';
import { toTypeScript, pascal, DEFAULTS, type TsOptions } from './logic';

const EXAMPLE = `{
  "id": 4821,
  "email": "asha@example.com",
  "verified": true,
  "profile": { "displayName": "Asha Rao", "avatarUrl": null },
  "roles": ["admin", "editor"],
  "orders": [
    { "id": "ord_1", "total": 42.5, "items": [{ "sku": "MUG-01", "qty": 2 }] },
    { "id": "ord_2", "total": 8.75, "coupon": "WELCOME", "items": [] }
  ]
}`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const opts: TsOptions = { ...DEFAULTS };
  const name = input({ value: opts.rootName, autocomplete: 'off', spellcheck: 'false' });
  name.addEventListener('input', () => { opts.rootName = name.value.trim() || 'Root'; run(); });
  const style = segmented('Declare as', [{ value: 'interface', label: 'interface' }, { value: 'type', label: 'type' }], opts.style, (v) => { opts.style = v as TsOptions['style']; run(); });
  const optional = checkbox('Optional when missing', opts.optional, (v) => { opts.optional = v; run(); });
  const ro = checkbox('readonly', opts.readonly, (v) => { opts.readonly = v; run(); });
  const exp = checkbox('export', opts.exported, (v) => { opts.exported = v; run(); });

  const src = textInput('JSON sample', {
    rows: 16, placeholder: 'Paste a JSON sample here, or press Try an example.', example: () => EXAMPLE, onInput: () => schedule(),
    openFile: { accept: ['.json', 'application/json'], onError: (m) => ctx.error(m), onFile: (f) => { name.value = pascal(baseName(f.name)); opts.rootName = name.value; } },
  });
  const out = textOutput('TypeScript', { rows: 16, filename: () => `${pascal(opts.rootName)}.ts`, mime: 'text/plain', placeholder: 'TypeScript types appear here.' });

  root.append(
    css('json-to-typescript'),
    h('div', { class: 'toolbar' }, field('Root type name', name), h('div', { class: 'field' }, h('span', { class: 'label' }, 'Declare as'), style), optional, ro, exp),
    h('div', { class: 'split' }, src.el, out.el),
  );

  const schedule = debounce(() => run(), 150);
  function run() {
    const text = src.area.value;
    if (!text.trim()) { out.set(''); ctx.error(null); return; }
    try {
      const v = jsonParse(text);
      out.set(toTypeScript(v, opts));
      ctx.error(null);
      announce('Types updated');
    } catch (e) {
      out.set('');
      ctx.error(e instanceof Error ? e.message : String(e));
    }
  }

  const first = ctx.initialFiles[0];
  if (first) first.text().then((t) => { src.area.value = t; run(); }).catch(() => ctx.error(`Could not read ${first.name}.`));
}
