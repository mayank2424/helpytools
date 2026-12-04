import type { ToolContext } from '../../kit/types';
import { h, announce, debounce, copyButton } from '../../kit/dom';
import { readText } from '../../kit/files';
import { wrapForPreview, countTags } from './logic';

const SAMPLE = `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>Hello</title>
  <style>
    body { font-family: system-ui, sans-serif; padding: 24px; background: #fdf8f2; color: #2b2118; }
    .card { max-width: 420px; padding: 20px; border-radius: 16px; background: white; box-shadow: 0 8px 24px rgba(0,0,0,.08); }
    button { padding: 10px 16px; border: 0; border-radius: 10px; background: #c2410c; color: white; font-weight: 600; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Hello there</h1>
    <p>Edit this HTML and the preview updates as you type.</p>
    <button>A button</button>
  </div>
</body>
</html>`;

const css = `
.dv-hv { display: grid; gap: 12px; }
.dv-hv__bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.dv-hv__bar .sp { flex: 1; }
.dv-hv__seg { display: inline-flex; padding: 3px; border-radius: 12px; background: var(--surface-2); }
.dv-hv__seg button { height: 32px; padding: 0 12px; border: 0; border-radius: 9px; background: transparent; color: var(--ink-2); font: 500 13px/1 var(--sans); cursor: pointer; }
.dv-hv__seg button[aria-pressed='true'] { background: var(--surface); color: var(--ink); box-shadow: var(--shadow-1); }
.dv-hv__tog { display: inline-flex; align-items: center; gap: 8px; font-size: 13.5px; color: var(--ink-2); }
.dv-hv__split { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; min-height: 520px; }
.dv-hv__code { width: 100%; min-height: 520px; resize: vertical; padding: 14px; border: 1px solid var(--line); border-radius: 16px; background: var(--surface); color: var(--ink); font: 13.5px/1.55 var(--mono); tab-size: 2; white-space: pre; overflow: auto; }
.dv-hv__code:focus { outline: none; border-color: var(--accent); box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 18%, transparent); }
.dv-hv__stage { display: flex; justify-content: center; padding: 10px; border: 1px solid var(--line); border-radius: 16px; background: repeating-conic-gradient(var(--surface-2) 0 25%, var(--surface) 0 50%) 0 0 / 16px 16px; overflow: auto; }
.dv-hv__frame { width: 100%; height: 100%; min-height: 500px; border: 0; border-radius: 10px; background: #fff; box-shadow: var(--shadow-1); transition: width .25s ease; }
.dv-hv__status { font-size: 13px; color: var(--ink-2); }
@media (max-width: 900px) { .dv-hv__split { grid-template-columns: minmax(0, 1fr); } .dv-hv__code { min-height: 300px; } }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const code = h('textarea', { class: 'dv-hv__code', spellcheck: 'false', autocomplete: 'off', 'aria-label': 'HTML code', 'data-hv-code': '' }) as HTMLTextAreaElement;
  code.value = SAMPLE;
  const frame = h('iframe', { class: 'dv-hv__frame', title: 'Live preview', sandbox: '', 'data-hv-frame': '' }) as HTMLIFrameElement;
  const status = h('p', { class: 'dv-hv__status', 'aria-live': 'polite' });
  let scripts = false;

  const render = () => {
    frame.setAttribute('sandbox', scripts ? 'allow-scripts allow-modals' : '');
    frame.srcdoc = wrapForPreview(code.value);
    const n = countTags(code.value);
    status.textContent = `${n} ${n === 1 ? 'element' : 'elements'} · ${code.value.length.toLocaleString()} characters · scripts ${scripts ? 'on' : 'off'}`;
  };
  const live = debounce(render, 250);
  code.addEventListener('input', live);
  code.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || e.shiftKey) return;
    e.preventDefault();
    const { selectionStart: a, selectionEnd: b } = code;
    code.setRangeText('  ', a, b, 'end');
    live();
  });

  const widths: [string, string][] = [['Full', '100%'], ['Tablet', '768px'], ['Phone', '390px']];
  const seg = h('div', { class: 'dv-hv__seg', role: 'group', 'aria-label': 'Preview width' }, ...widths.map(([label, w], i) => {
    const b = h('button', { type: 'button', 'aria-pressed': String(i === 0) }, label);
    b.addEventListener('click', () => { frame.style.width = w; seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
    return b;
  }));

  const tog = h('input', { type: 'checkbox', role: 'switch', 'data-hv-scripts': '' }) as HTMLInputElement;
  tog.addEventListener('change', () => { scripts = tog.checked; render(); announce(scripts ? 'Scripts on in the preview' : 'Scripts off'); });

  const fmt = h('button', { type: 'button', class: 'btn btn--ghost btn--sm', 'data-hv-format': '' }, 'Format');
  fmt.addEventListener('click', async () => {
    fmt.setAttribute('aria-busy', 'true');
    try {
      const { formatCode } = await import('../code-formatter/logic');
      code.value = await formatCode(code.value, 'html', { printWidth: 100, indent: '2', semi: true, singleQuote: false });
      render(); ctx.error(null); announce('Formatted');
    } catch (e) { ctx.error(`Could not format: ${e instanceof Error ? e.message.split('\n')[0] : String(e)}`); }
    fmt.removeAttribute('aria-busy');
  });

  const openInput = h('input', { type: 'file', accept: '.html,.htm,text/html', class: 'sr-only' }) as HTMLInputElement;
  const open = h('label', { class: 'btn btn--ghost btn--sm' }, 'Open file', openInput);
  const load = async (f: File) => { code.value = await readText(f); render(); announce(`Opened ${f.name}`); };
  openInput.addEventListener('change', () => { const f = openInput.files?.[0]; if (f) void load(f); openInput.value = ''; });

  const dl = h('button', { type: 'button', class: 'btn btn--ghost btn--sm' }, 'Download');
  dl.addEventListener('click', () => {
    const a = h('a', { href: URL.createObjectURL(new Blob([code.value], { type: 'text/html' })), download: 'page.html' }) as HTMLAnchorElement;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });

  const style = h('style', null, css);
  const wrap = h('div', { class: 'dv-hv' },
    h('div', { class: 'dv-hv__bar' }, open, fmt, copyButton(() => code.value, 'Copy HTML'), dl, h('span', { class: 'sp' }),
      h('label', { class: 'dv-hv__tog' }, tog, 'Run scripts'), seg),
    h('div', { class: 'dv-hv__split' }, code, h('div', { class: 'dv-hv__stage' }, frame)),
    status);
  root.append(style, wrap);
  const first = ctx.initialFiles.find((f) => /\.html?$/i.test(f.name) || f.type === 'text/html');
  if (first) void load(first); else render();
}
