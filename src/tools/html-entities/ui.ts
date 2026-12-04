import type { ToolContext } from '../../kit/types';
import { h, select, checkbox, segmented, field, debounce } from '../../kit/dom';
import { css, textInput, textOutput } from '../json-formatter/devkit';
import { encode, decode, type Style } from './logic';

type Mode = 'encode' | 'decode';
const EXAMPLES: Record<Mode, string> = {
  encode: '<p class="price">Café crème: 4,50 € & up</p>\n<script>alert("hi")</script>',
  decode: '&lt;p class=&quot;price&quot;&gt;Caf&eacute; cr&egrave;me: 4,50&nbsp;&euro; &amp; up&lt;/p&gt; &#x1F375;',
};

export function mount(root: HTMLElement, ctx: ToolContext) {
  let mode: Mode = 'encode';
  let nonAscii = false;
  let style: Style = 'named';
  const modeSeg = segmented('Mode', [{ value: 'encode', label: 'Encode' }, { value: 'decode', label: 'Decode' }], mode, (v) => { mode = v as Mode; paint(); run(); });
  const naBox = checkbox('Also encode non-ASCII characters', false, (v) => { nonAscii = v; paint(); run(); });
  const styleSel = select([{ value: 'named', label: 'Named where possible' }, { value: 'decimal', label: 'Decimal (&#233;)' }, { value: 'hex', label: 'Hex (&#xE9;)' }], style, (v) => { style = v as Style; run(); });
  const styleField = field('Write them as', styleSel);
  const src = textInput('Input', { rows: 10, placeholder: 'Paste text or HTML here, or press Try an example.', example: () => EXAMPLES[mode], onInput: () => schedule() });
  const out = textOutput('Result', { rows: 10, filename: () => (mode === 'encode' ? 'encoded.html' : 'decoded.txt'), mime: mode === 'encode' ? 'text/html' : 'text/plain' });
  const note = h('p', { class: 'notice', hidden: true });

  root.append(
    css('html-entities'),
    h('div', { class: 'toolbar' }, h('div', { class: 'field' }, h('span', { class: 'label' }, 'Mode'), modeSeg), naBox, styleField),
    h('div', { class: 'split' }, src.el, h('div', { class: 'stack' }, out.el, note)),
  );
  function paint() { naBox.hidden = mode !== 'encode'; styleField.hidden = mode !== 'encode' || !nonAscii; }
  const schedule = debounce(() => run(), 120);
  function run() {
    const t = src.area.value;
    note.hidden = true;
    ctx.error(null);
    if (!t) { out.set(''); return; }
    if (mode === 'encode') { out.set(encode(t, { nonAscii, style })); return; }
    const r = decode(t);
    out.set(r.text);
    if (r.unknown.length) { note.hidden = false; note.textContent = `Left as they are (not HTML 4 entity names): ${r.unknown.slice(0, 10).join(' ')}`; }
  }
  paint();
}
