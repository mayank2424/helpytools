import type { ToolContext } from '../../kit/types';
import { h, select, checkbox, segmented, field, debounce } from '../../kit/dom';
import { css, textInput, textOutput } from '../json-formatter/devkit';
import { escapeString, unescapeString, LANGS, type Lang } from './logic';

const EXAMPLE_ESC = 'She said "it\'s done"\n\tPath: C:\\Users\\asha\\café.txt';
const EXAMPLES_UN: Record<Lang, string> = {
  json: 'She said \\"it\'s done\\"\\n\\tPath: C:\\\\Users\\\\asha\\\\caf\\u00e9.txt',
  js: 'She said \\"it\\\'s done\\"\\n\\tPath: C:\\\\Users\\\\asha\\\\caf\\u00e9.txt',
  html: 'She said &quot;it&#39;s done&quot; &amp; left',
  url: 'She%20said%20%22it\'s%20done%22',
  csv: '"She said ""it\'s done"", then left"',
  regex: 'C:\\\\Users\\\\asha\\\\caf\\.txt \\(v2\\)',
};

/** PRESET keys: `lang` (one of the LANGS values), `dir` (escape or unescape). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  let lang: Lang = LANGS.some((l) => l.value === ctx.preset.lang) ? (ctx.preset.lang as Lang) : 'json';
  let dir: 'escape' | 'unescape' = ctx.preset.dir === 'unescape' ? 'unescape' : 'escape';
  let ascii = false;
  let csvAlways = false;
  const langSel = select(LANGS, lang, (v) => { lang = v as Lang; paint(); run(); });
  const dirSeg = segmented('Direction', [{ value: 'escape', label: 'Escape' }, { value: 'unescape', label: 'Unescape' }], dir, (v) => { dir = v as typeof dir; paint(); run(); });
  const asciiBox = checkbox('Escape non-ASCII as \\u', false, (v) => { ascii = v; run(); });
  const csvBox = checkbox('Always quote', false, (v) => { csvAlways = v; run(); });
  const src = textInput('Input', { rows: 10, placeholder: 'Paste the text here, or press Try an example.', example: () => (dir === 'escape' ? EXAMPLE_ESC : EXAMPLES_UN[lang]), onInput: () => schedule() });
  const out = textOutput('Result', { rows: 10, filename: () => `${dir === 'escape' ? 'escaped' : 'unescaped'}.txt` });

  root.append(
    css('string-escape'),
    h('div', { class: 'toolbar' }, field('Language', langSel), h('div', { class: 'field' }, h('span', { class: 'label' }, 'Direction'), dirSeg), asciiBox, csvBox),
    h('div', { class: 'split' }, src.el, out.el),
  );
  function paint() {
    asciiBox.hidden = !(dir === 'escape' && (lang === 'json' || lang === 'js'));
    csvBox.hidden = !(dir === 'escape' && lang === 'csv');
  }
  const schedule = debounce(() => run(), 120);
  function run() {
    const t = src.area.value;
    if (!t) { out.set(''); ctx.error(null); return; }
    try {
      out.set(dir === 'escape' ? escapeString(t, lang, { asciiOnly: ascii, csvAlways }) : unescapeString(t, lang));
      ctx.error(null);
    } catch (e) {
      out.set('');
      ctx.error(e instanceof Error ? e.message : String(e));
    }
  }
  paint();
}
