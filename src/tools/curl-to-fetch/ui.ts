import type { ToolContext } from '../../kit/types';
import { h, debounce } from '../../kit/dom';
import { css, textInput, textOutput } from '../json-formatter/devkit';
import { parseCurl, toFetch, toPython, CurlError } from './logic';

const EXAMPLE = `curl -X POST 'https://api.example.com/v1/orders?notify=true' \\
  -H 'Authorization: Bearer YOUR_API_KEY' \\
  -H 'Content-Type: application/json' \\
  -b 'session=abc123' \\
  --data-raw '{"sku":"MUG-01","qty":2,"gift":false,"note":null}' \\
  --compressed`;

/** PRESET keys: `first` (fetch or python, which output is shown first). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  const input = textInput('curl command', { rows: 8, placeholder: "curl https://api.example.com -H 'Accept: application/json'", example: () => EXAMPLE, onInput: () => schedule() });
  const js = textOutput('JavaScript fetch()', { rows: 14, filename: () => 'request.js', mime: 'text/javascript', placeholder: 'fetch() code appears here.' });
  const py = textOutput('Python requests', { rows: 14, filename: () => 'request.py', mime: 'text/x-python', placeholder: 'Python code appears here.' });
  const notes = h('ul', { class: 'stack', style: 'gap:6px;margin:0;padding-left:20px', 'aria-label': 'Notes' });
  const notesWrap = h('div', { class: 'notice', hidden: true }, h('p', { class: 'label', style: 'margin-bottom:6px' }, 'Notes'), notes);
  root.append(css('curl-to-fetch'), input.el, notesWrap, h('div', { class: 'split' }, ...(ctx.preset.first === 'python' ? [py.el, js.el] : [js.el, py.el])));

  const schedule = debounce(() => run(), 150);
  function run() {
    const text = input.area.value;
    if (!text.trim()) { js.set(''); py.set(''); notesWrap.hidden = true; ctx.error(null); return; }
    try {
      const r = parseCurl(text);
      js.set(toFetch(r)); py.set(toPython(r)); ctx.error(null);
      notes.replaceChildren(...r.notes.map((n) => h('li', null, n)));
      notesWrap.hidden = !r.notes.length;
    } catch (e) {
      js.set(''); py.set(''); notesWrap.hidden = true;
      ctx.error(e instanceof CurlError ? e.message : `Could not read this command: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
}
