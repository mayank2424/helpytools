import type { ToolContext } from '../../kit/types';
import { h, segmented, checkbox, debounce, announce } from '../../kit/dom';
import { baseName, extOf } from '../../kit/files';
import { formatBytes, sizeChange } from '../../kit/format';
import { runJob } from '../../kit/job';
import { css, textInput, textOutput, loadTextFile } from '../json-formatter/devkit';
import type { MinLang, MinInput } from './logic';

const WORKER_OVER = 100_000;
const EXT: Record<MinLang, string> = { javascript: 'js', css: 'css', html: 'html' };
const EXAMPLES: Record<MinLang, string> = {
  javascript: `/*! cart.js | MIT License */
// Add up a shopping cart, applying a percentage discount.
function cartTotal(items, discountPercent = 0) {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discount = subtotal * (discountPercent / 100);
  return Math.round((subtotal - discount) * 100) / 100;
}

console.log(cartTotal([{ price: 12.5, quantity: 2 }, { price: 8.75, quantity: 1 }], 10));
`,
  css: `/* Card component */
.card {
  display: flex;
  gap: 12px;
  padding: 16px 20px;
  border: 1px solid #ddd;
  width: calc(100% - 2 * 16px);
}

.card :hover,
.card > .title {
  color: #333 !important;
}

@media screen and (max-width: 600px) {
  .card { flex-direction: column; }
}
`,
  html: `<!DOCTYPE html>
<html lang="en">
  <head>
    <!-- Page head -->
    <meta charset="utf-8">
    <title>Order confirmed</title>
    <style>
      body { margin: 0; font-family: system-ui; }
    </style>
  </head>
  <body>
    <h1>Thanks,   Asha!</h1>
    <p>Your order <b>#1042</b> ships <em>tomorrow</em>.</p>
    <pre>
  Mug      x2
  Tea      x1
    </pre>
  </body>
</html>
`,
};

/** PRESET keys: `lang` (javascript, css or html, the starting language). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  let lang: MinLang = ['javascript', 'css', 'html'].includes(ctx.preset.lang as string) ? (ctx.preset.lang as MinLang) : 'javascript';
  let fileBase = 'minified';
  const o = { keepLicense: true, mangle: true, module: false, keepComments: false, minifyStyles: true };
  let seq = 0;
  const onError = (m: string) => ctx.error(m);

  const input = textInput('Code input', {
    rows: 14, placeholder: 'Paste code here, open a file, or press Try an example.', example: () => EXAMPLES[lang], onInput: () => schedule(),
    openFile: { accept: ctx.meta.accepts || [], onError, onFile: (f) => { fileBase = baseName(f.name); setLangFromExt(extOf(f.name)); } },
  });
  const out = textOutput('Minified code', { rows: 14, filename: () => `${fileBase}.min.${EXT[lang]}`, mime: 'text/plain', placeholder: 'Minified code appears here.' });
  const stats = h('div', { class: 'stat-row' });

  const langSeg = segmented('Language', [{ value: 'javascript', label: 'JavaScript' }, { value: 'css', label: 'CSS' }, { value: 'html', label: 'HTML' }], lang, (v) => { lang = v as MinLang; paintOpts(); run(); });
  const optLicense = checkbox('Keep license comments', o.keepLicense, (v) => { o.keepLicense = v; run(); });
  const optMangle = checkbox('Shorten variable names', o.mangle, (v) => { o.mangle = v; run(); });
  const optModule = checkbox('ES module', o.module, (v) => { o.module = v; run(); });
  const optComments = checkbox('Keep comments', o.keepComments, (v) => { o.keepComments = v; run(); });
  const optStyles = checkbox('Minify inline styles', o.minifyStyles, (v) => { o.minifyStyles = v; run(); });
  const paintOpts = () => {
    optLicense.hidden = lang === 'html';
    optMangle.hidden = optModule.hidden = lang !== 'javascript';
    optComments.hidden = optStyles.hidden = lang !== 'html';
  };
  const setLangFromExt = (ext: string) => {
    const l: MinLang | undefined = /^(m|c)?js$/.test(ext) ? 'javascript' : ext === 'css' ? 'css' : /^html?$/.test(ext) ? 'html' : undefined;
    if (!l) return;
    lang = l;
    langSeg.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', String(['javascript', 'css', 'html'][k] === l)));
    paintOpts();
  };

  root.append(css('code-minifier'),
    h('div', { class: 'toolbar' }, h('div', { class: 'field' }, h('span', { class: 'label' }, 'Language'), langSeg), optLicense, optMangle, optModule, optComments, optStyles),
    h('div', { class: 'split' }, input.el, out.el), stats);
  paintOpts();

  const schedule = debounce(() => run(), 250);
  async function run() {
    const my = ++seq;
    const code = input.area.value;
    if (!code.trim()) { out.set(''); stats.replaceChildren(); ctx.error(null); return; }
    const job: MinInput = { lang, code, ...o };
    try {
      let res: string;
      if (code.length > WORKER_OVER) res = await runJob<string>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), job);
      else res = await (await import('./logic')).minifyAny(job);
      if (my !== seq) return;
      out.set(res); ctx.error(null);
      const { byteLength } = await import('./logic');
      const before = byteLength(code), after = byteLength(res);
      stats.replaceChildren(
        h('div', { class: 'stat' }, h('b', null, formatBytes(before)), h('span', null, 'Before')),
        h('div', { class: 'stat' }, h('b', null, formatBytes(after)), h('span', null, 'After')),
        h('div', { class: 'stat' }, h('b', null, sizeChange(before, after) || 'same size'), h('span', null, `${before - after} bytes saved`)));
      announce(`Minified: ${formatBytes(before)} to ${formatBytes(after)}`);
    } catch (e) {
      if (my !== seq) return;
      out.set(''); stats.replaceChildren();
      ctx.error(e instanceof Error ? e.message : String(e));
    }
  }

  const first = ctx.initialFiles[0];
  if (first) { fileBase = baseName(first.name); setLangFromExt(extOf(first.name)); loadTextFile(first, (v) => { input.area.value = v; run(); }, onError); }
}
