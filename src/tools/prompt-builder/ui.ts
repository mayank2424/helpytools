import type { ToolContext } from '../../kit/types';
import { h, button, field, input, textarea, segmented, select, debounce, announce } from '../../kit/dom';
import { downloadFile } from '../../kit/download';
import { makeFile } from '../../kit/files';
import { loadJson, saveJson } from '../diskdebt/mackit';
import { fileButton } from '../json-formatter/devkit';
import { css, tokenizerPicker, tokenizerInfo, countTokens } from '../token-counter/aikit';
import { num } from '../token-counter/tokens';
import { extractVars, fill, render, toJson, fromJson, SECTION_LABELS, type Sections, type PromptFormat } from './logic';

const DRAFTS = 'helpytools:prompt-builder:drafts';
const CURRENT = 'helpytools:prompt-builder:current';

interface Draft { name: string; saved: string; sections: Sections; format: PromptFormat; values: Record<string, string> }

const EMPTY: Sections = { role: '', task: '', context: '', examples: '', constraints: '', output: '' };
const EXAMPLE: Sections = {
  role: 'You are a senior support agent for {{product}}. You write clear, kind and short replies.',
  task: 'Reply to the customer email below. Solve the problem if you can; if you cannot, say what happens next.',
  context: 'Customer email:\n{{email}}\n\nOur refund policy: refunds within 30 days of purchase, no questions asked.',
  examples: 'Email: "I was charged twice."\nReply: "Sorry about that! I have refunded the second charge; you will see it in 3 to 5 days."',
  constraints: '- Under 120 words.\n- No promises we cannot keep.\n- Sign off as {{agent_name}}.',
  output: 'Plain text, ready to paste into the email client.',
};
const HINTS: Record<keyof Sections, string> = {
  role: 'Who the model should be. Becomes the first line.',
  task: 'What to do, in one or two sentences.',
  context: 'Background, documents or data the task needs.',
  examples: 'One or more input and output pairs to copy.',
  constraints: 'Rules: length, tone, what to avoid.',
  output: 'The exact shape of the answer: JSON, a list, a table.',
};

const CSS = `
.pb-vars { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 10px; }
.pb-drafts { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.pb-drafts li { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; padding: 8px 12px; border: 1px solid var(--rule); border-radius: 8px; background: var(--card); }
.pb-drafts span { font-size: 14px; word-break: break-word; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const cur = loadJson<{ sections?: Sections; format?: PromptFormat; values?: Record<string, string> }>(CURRENT, {});
  let format: PromptFormat = cur.format || 'markdown';
  const values: Record<string, string> = { ...cur.values };
  const areas = {} as Record<keyof Sections, HTMLTextAreaElement>;
  const sectionFields = (Object.keys(SECTION_LABELS) as (keyof Sections)[]).map((k) => {
    areas[k] = textarea({ rows: k === 'context' || k === 'examples' ? 5 : 3, placeholder: HINTS[k] });
    areas[k].value = cur.sections?.[k] || '';
    areas[k].addEventListener('input', () => later());
    return field(SECTION_LABELS[k].title, areas[k]);
  });
  const sections = (): Sections => Object.fromEntries(Object.entries(areas).map(([k, a]) => [k, a.value])) as unknown as Sections;
  const setSections = (s: Sections) => { for (const k of Object.keys(areas) as (keyof Sections)[]) areas[k].value = s[k] || ''; };

  const fmtSeg = segmented('Prompt format', [{ value: 'markdown', label: 'Markdown' }, { value: 'xml', label: 'XML tags' }, { value: 'plain', label: 'Plain' }], format, (v) => { format = v as PromptFormat; later(); });
  const varsBox = h('div', { class: 'pb-vars' });
  const varInputs = new Map<string, HTMLInputElement>();
  const preview = textarea({ readonly: true, class: 'textarea dv-out', rows: 16, placeholder: 'The finished prompt appears here as you type.' });
  preview.id = 'pb-preview';
  const stats = h('div', { class: 'stat-row', role: 'group', 'aria-label': 'Prompt size' });
  const picker = tokenizerPicker(() => later());
  let seq = 0;

  const out = () => fill(render(sections(), format), values);
  const filename = (ext: string) => `prompt.${ext}`;
  const copyBtn = button('Copy', async () => {
    const { copyText } = await import('../../kit/download');
    copyBtn.textContent = (await copyText(out())) ? 'Copied' : 'Press Cmd+C to copy';
    setTimeout(() => (copyBtn.textContent = 'Copy'), 1400);
  }, 'ghost', { class: 'btn--sm' });
  const exportSel = select([{ value: 'txt', label: 'Text (.txt)' }, { value: 'md', label: 'Markdown (.md)' }, { value: 'json', label: 'JSON (.json)' }], 'md');
  const exportBtn = button('Download', () => {
    const kind = exportSel.value;
    if (kind === 'json') downloadFile(makeFile(toJson(sections(), format, values), filename('json'), 'application/json'));
    else downloadFile(makeFile(out(), filename(kind), kind === 'md' ? 'text/markdown' : 'text/plain'));
  }, '', { class: 'btn--sm' });
  const importBtn = fileButton('Open a JSON export', ['.json', 'application/json'], async (f) => {
    const r = fromJson(await f.text());
    if (!r) { ctx.error(`${f.name} is not a prompt exported from this page. Pick a .json file made with Download as JSON.`); return; }
    ctx.error(null); setSections(r.sections); format = r.format; Object.assign(values, r.variables); syncFormat(); run();
  });
  const syncFormat = () => fmtSeg.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(['markdown', 'xml', 'plain'][i] === format)));

  // Drafts
  const draftName = input({ placeholder: 'Support reply v2', maxlength: '80' });
  const draftList = h('ul', { class: 'pb-drafts', 'aria-label': 'Saved drafts' });
  const drafts = () => loadJson<Draft[]>(DRAFTS, []);
  const paintDrafts = () => {
    const list = drafts();
    draftList.replaceChildren(...(list.length ? list.map((d, i) => h('li', null, h('span', null, `${d.name} `, h('span', { class: 'muted' }, d.saved)),
      h('div', { class: 'row' },
        button('Load', () => { setSections(d.sections); format = d.format; Object.assign(values, d.values); syncFormat(); run(); announce(`Loaded ${d.name}.`); }, 'ghost', { class: 'btn--sm', 'aria-label': `Load ${d.name}` }),
        button('Delete', () => { const l = drafts(); l.splice(i, 1); saveJson(DRAFTS, l); paintDrafts(); }, 'ghost', { class: 'btn--sm', 'aria-label': `Delete ${d.name}` }))))
      : [h('li', { class: 'muted' }, 'No drafts yet. Drafts stay in this browser.')]));
  };
  const saveDraft = button('Save draft', () => {
    const name = draftName.value.trim() || `Draft ${drafts().length + 1}`;
    const list = drafts().filter((d) => d.name !== name);
    list.unshift({ name, saved: new Date().toISOString().slice(0, 16).replace('T', ' '), sections: sections(), format, values: { ...values } });
    saveJson(DRAFTS, list.slice(0, 50)); paintDrafts(); draftName.value = ''; announce(`Saved ${name}.`);
  }, 'ghost');

  async function run() {
    const s = sections();
    saveJson(CURRENT, { sections: s, format, values });
    const vars = extractVars(...Object.values(s));
    for (const [k, el] of varInputs) if (!vars.includes(k)) { el.closest('.field')?.remove(); varInputs.delete(k); }
    for (const v of vars) {
      if (varInputs.has(v)) continue;
      const el = input({ value: values[v] || '', placeholder: `Value for ${v}` });
      el.addEventListener('input', () => { values[v] = el.value; later(); });
      varInputs.set(v, el);
      varsBox.append(field(`{{${v}}}`, el));
    }
    if (!vars.length) varsBox.replaceChildren(h('p', { class: 'ai-note' }, 'Type {{name}} in any section to add a variable. Its value box appears here.'));
    else varsBox.querySelector('.ai-note')?.remove();
    const text = out();
    preview.value = text;
    const missing = vars.filter((v) => !values[v]);
    const my = ++seq;
    let tokens = 0;
    try { if (picker.isReady()) tokens = (await countTokens(picker.get(), [text]))[0]; } catch { /* shown as waiting */ }
    if (my !== seq) return;
    const model = picker.get();
    stats.replaceChildren(
      h('div', { class: 'stat' }, h('span', null, model === 'estimate' ? 'Tokens, estimated' : `Tokens, ${tokenizerInfo(model).short}`), h('b', { 'data-tokens': '' }, picker.isReady() ? num(tokens) : 'waiting')),
      h('div', { class: 'stat' }, h('span', null, 'Characters'), h('b', null, num(text.length))),
      h('div', { class: 'stat' }, h('span', null, 'Variables left'), h('b', { 'data-missing': '' }, String(missing.length))));
    copyBtn.disabled = exportBtn.disabled = !text;
  }
  const later = debounce(run, 150);

  root.append(css('prompt-builder', CSS),
    h('div', { class: 'row' },
      button('Try an example', () => { setSections(EXAMPLE); Object.assign(values, { product: 'Acme Notes', email: 'Hi, I bought the yearly plan last week but I meant to buy monthly. Can I switch?', agent_name: 'Sam' }); varInputs.forEach((el, k) => (el.value = values[k] || '')); run(); }, 'ghost', { class: 'btn--sm' }),
      button('Clear', () => { setSections(EMPTY); run(); }, 'ghost', { class: 'btn--sm' }),
      importBtn),
    h('div', { class: 'split' },
      h('div', { class: 'stack' }, h('div', { class: 'field' }, h('span', { class: 'label' }, 'Prompt format'), fmtSeg), ...sectionFields),
      h('div', { class: 'stack' },
        h('section', { class: 'stack', 'aria-label': 'Variables' }, h('h2', { class: 'mk-h3' }, 'Variables'), varsBox),
        stats,
        h('div', { class: 'field' }, h('div', { class: 'dv-head' }, h('label', { for: 'pb-preview' }, 'Preview'), h('div', { class: 'dv-actions' }, copyBtn)), preview),
        h('div', { class: 'toolbar' }, field('Download as', exportSel), exportBtn),
        picker.el,
        h('section', { class: 'stack', 'aria-label': 'Drafts' }, h('h2', { class: 'mk-h3' }, 'Drafts'),
          h('div', { class: 'toolbar' }, field('Draft name', draftName), saveDraft), draftList))));
  paintDrafts();
  run();
}
