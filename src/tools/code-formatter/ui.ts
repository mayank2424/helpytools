import type { ToolContext } from '../../kit/types';
import { h, select, field, checkbox, debounce } from '../../kit/dom';
import { baseName, extOf } from '../../kit/files';
import { css, textInput, textOutput, loadTextFile } from '../json-formatter/devkit';
import { LANGS, langForExt, type Lang, type FormatOptions } from './logic';

const EXAMPLES: Record<Lang, string> = {
  javascript: `import {readFile} from 'node:fs/promises'
async function load(path,{retries=3}={}){for(let i=0;i<retries;i++){try{return JSON.parse(await readFile(path,"utf8"))}catch(e){if(i===retries-1)throw e}}}
export const config = await load('./config.json',{retries:2})`,
  typescript: `type User={id:number,name:string,email?:string}
export function greet(u:User):string{return u.email?\`Hi \${u.name} <\${u.email}>\`:"Hi "+u.name}
const users:User[]=[{id:1,name:"Asha"},{id:2,name:"Sam",email:"sam@example.com"}]`,
  html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Order</title><style>body{font-family:system-ui;margin:0}h1{color:#333}</style></head><body><h1>Thanks!</h1><p>Your order <b>#1042</b> ships <em>tomorrow</em>.</p><ul><li>Mug</li><li>Tea</li></ul></body></html>`,
  css: `.card{display:flex;gap:12px;padding:16px 20px;border:1px solid #ddd;border-radius:8px}.card:hover{border-color:#333}@media (max-width:600px){.card{flex-direction:column}}`,
  scss: `$gap:12px;.card{display:flex;gap:$gap;&:hover{border-color:#333}.title{font-weight:600;@media (max-width:600px){font-size:14px}}}`,
  json: `{"name":"HelpyTools","version":"1.0.0","scripts":{"dev":"astro dev","build":"astro build"},"keywords":["tools","privacy"]}`,
  markdown: `Release notes
===
*  Faster search
*  New **tray** for files
1) Open a tool
1) Drop a file
Visit [HelpyTools](https://helpytools.site)`,
  yaml: `name: deploy
on: {push: {branches: [main]}}
jobs:
    build:
        runs-on: ubuntu-latest
        steps: [{uses: actions/checkout@v4}, {run: npm ci}]`,
};

/** PRESET keys: `lang` (one of the LANGS values, the starting language). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  let lang: Lang = LANGS.some((l) => l.value === ctx.preset.lang) ? (ctx.preset.lang as Lang) : 'javascript';
  let fileBase = 'formatted';
  const opts: FormatOptions = { printWidth: 80, indent: '2', semi: true, singleQuote: false };
  let seq = 0;
  let loaded = false;
  const onError = (m: string) => ctx.error(m);

  const input = textInput('Code input', {
    rows: 16, placeholder: 'Paste code here, open a file, or press Try an example.', example: () => EXAMPLES[lang], onInput: () => schedule(),
    openFile: { accept: ctx.meta.accepts || [], onError, onFile: (f) => {
      fileBase = baseName(f.name);
      const l = langForExt(extOf(f.name));
      if (l) { lang = l; langSel.value = l; }
    } },
  });
  const out = textOutput('Formatted code', { rows: 16, filename: () => `${fileBase}.${LANGS.find((l) => l.value === lang)!.ext}`, mime: 'text/plain', placeholder: 'Formatted code appears here.' });
  const status = h('p', { class: 'muted dv-small', role: 'status' });

  const langSel = select(LANGS.map(({ value, label }) => ({ value, label })), lang, (v) => { lang = v as Lang; run(); });
  const indSel = select([{ value: '2', label: '2 spaces' }, { value: '4', label: '4 spaces' }, { value: 'tab', label: 'Tabs' }], '2', (v) => { opts.indent = v as FormatOptions['indent']; run(); });
  const widthSel = select(['60', '80', '100', '120'].map((v) => ({ value: v, label: `${v} characters` })), '80', (v) => { opts.printWidth = Number(v); run(); });
  const semi = checkbox('Semicolons', true, (v) => { opts.semi = v; run(); });
  const sq = checkbox('Single quotes', false, (v) => { opts.singleQuote = v; run(); });

  root.append(css('code-formatter'),
    h('div', { class: 'toolbar' }, field('Language', langSel), field('Indent', indSel), field('Line width', widthSel), semi, sq),
    h('div', { class: 'split' }, input.el, out.el), status);

  const schedule = debounce(() => run(), 300);
  async function run() {
    const my = ++seq;
    const code = input.area.value;
    if (!code.trim()) { out.set(''); ctx.error(null); status.textContent = ''; return; }
    if (!loaded) status.textContent = 'Loading the formatter';
    try {
      const { formatCode } = await import('./logic');
      const res = await formatCode(code, lang, opts);
      loaded = true;
      if (my !== seq) return;
      out.set(res); ctx.error(null);
      status.textContent = `Formatted as ${LANGS.find((l) => l.value === lang)!.label}.`;
    } catch (e) {
      if (my !== seq) return;
      const { explainError } = await import('./logic');
      out.set(''); status.textContent = '';
      const label = LANGS.find((l) => l.value === lang)!.label;
      if (e instanceof TypeError && /fetch|import|module/i.test(e.message)) { ctx.error('The formatter could not load. Check your connection and try again.'); return; }
      ctx.error(`This is not valid ${label}. ${explainError(e).message}`);
    }
  }

  const first = ctx.initialFiles[0];
  if (first) {
    fileBase = baseName(first.name);
    const l = langForExt(extOf(first.name));
    if (l) { lang = l; langSel.value = l; }
    loadTextFile(first, (v) => { input.area.value = v; run(); }, onError);
  }
}
