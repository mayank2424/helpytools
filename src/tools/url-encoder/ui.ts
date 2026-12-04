import type { ToolContext } from '../../kit/types';
import { h, select, checkbox, segmented, field, debounce, copyButton, announce } from '../../kit/dom';
import { css, textInput, textOutput } from '../json-formatter/devkit';
import { encode, decode, parseUrl, type Scope } from './logic';

type Mode = 'encode' | 'decode' | 'parse';
const EXAMPLES: Record<Mode, string> = {
  encode: 'name=Zoë Müller & co (50% off)',
  decode: 'https%3A%2F%2Fshop.example.com%2Fsearch%3Fq%3Dcaf%C3%A9%20au%20lait%26page%3D2',
  parse: 'https://shop.example.com:8443/search/results?q=caf%C3%A9+au+lait&page=2&sort=price&tag=new&tag=sale#reviews',
};

export function mount(root: HTMLElement, ctx: ToolContext) {
  let mode: Mode = 'encode';
  let scope: Scope = 'component';
  let plus = false;

  const modeSeg = segmented('Mode', [{ value: 'encode', label: 'Encode' }, { value: 'decode', label: 'Decode' }, { value: 'parse', label: 'Parse URL' }], mode, (v) => { mode = v as Mode; paint(); run(); });
  const scopeSel = select([{ value: 'component', label: 'Component (encodes / ? & =)' }, { value: 'uri', label: 'Whole URL (keeps / ? & =)' }], scope, (v) => { scope = v as Scope; run(); });
  const scopeField = field('Encode as', scopeSel);
  const plusBox = checkbox('Spaces as +', false, (v) => { plus = v; run(); });

  const src = textInput('Input', { rows: 8, placeholder: 'Paste text or a URL here, or press Try an example.', example: () => EXAMPLES[mode], onInput: () => schedule() });
  const out = textOutput('Result', { rows: 8, filename: () => (mode === 'encode' ? 'encoded.txt' : 'decoded.txt') });

  const partsBody = h('tbody');
  const paramsBody = h('tbody');
  let paramsJson = '';
  const paramsCopy = copyButton(() => paramsJson, 'Copy as JSON');
  const paramsWrap = h('div', { class: 'stack' },
    h('div', { class: 'dv-head' }, h('h2', { style: 'font-size:18px' }, 'Query parameters'), paramsCopy),
    h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Key'), h('th', { scope: 'col' }, 'Value (decoded)'))), paramsBody)));
  const parsed = h('div', { class: 'stack', hidden: true },
    h('h2', { style: 'font-size:18px' }, 'URL parts'),
    h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Part'), h('th', { scope: 'col' }, 'Value'))), partsBody)),
    paramsWrap);
  const outCol = h('div', { class: 'stack' }, out.el);

  root.append(
    css('url-encoder', '.ue-cell { font-family: var(--mono); word-break: break-all; }'),
    h('div', { class: 'toolbar' }, h('div', { class: 'field' }, h('span', { class: 'label' }, 'Mode'), modeSeg), scopeField, plusBox),
    h('div', { class: 'split' }, src.el, outCol),
    parsed,
  );

  function paint() {
    scopeField.hidden = mode !== 'encode';
    plusBox.hidden = mode === 'parse';
    outCol.hidden = mode === 'parse';
    if (mode !== 'parse') parsed.hidden = true;
  }

  const schedule = debounce(() => run(), 120);
  function run() {
    const t = src.area.value;
    if (!t) { out.set(''); parsed.hidden = true; ctx.error(null); return; }
    try {
      if (mode === 'parse') {
        const p = parseUrl(t);
        partsBody.replaceChildren(...p.parts.map((x) => h('tr', null, h('th', { scope: 'row' }, x.label), h('td', { class: 'ue-cell' }, x.value))));
        paramsBody.replaceChildren(...p.params.map((x) => h('tr', null, h('td', { class: 'ue-cell' }, x.key), h('td', { class: 'ue-cell' }, x.value))));
        paramsWrap.hidden = !p.params.length;
        const obj: Record<string, string | string[]> = {};
        for (const { key, value } of p.params) { const c = obj[key]; obj[key] = c === undefined ? value : Array.isArray(c) ? [...c, value] : [c, value]; }
        paramsJson = JSON.stringify(obj, null, 2);
        parsed.hidden = false;
        announce(`${p.params.length} query parameters`);
      } else {
        out.set(mode === 'encode' ? encode(t, scope, plus) : decode(t, plus));
      }
      ctx.error(null);
    } catch (e) {
      out.set(''); parsed.hidden = true;
      ctx.error(e instanceof Error ? e.message : String(e));
    }
  }
  paint();
}
