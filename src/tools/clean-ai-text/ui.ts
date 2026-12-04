import type { ToolContext } from '../../kit/types';
import { h, checkbox, select, field } from '../../kit/dom';
import { liveTool, opts } from '../word-counter/text-ui';
import { clean, scan, classify, HIDDEN, SPECIAL_SPACES, type JoinMode, type QuoteMode } from './logic';

const Z = '\u200B';
const SAMPLE = `⏺ Here is a summary of the changes I made to the${Z} project. The build now passes on every\n  platform and the tests cover the new parser.\n\n  Key points:\n  - The “config” loader reads YAML and${'\u00A0'}JSON files, and it falls back to the\n    defaults when a key is missing.\n  - Logging uses the shared helper.\n\n  \`\`\`js\n  const cfg = load('app.yaml');\n  \`\`\`\n\n  Let me know if you’d like me to continue.${Z}   \n`;

const CSS = `
.ca__found { display: flex; flex-wrap: wrap; gap: 6px; }
.ca__chip { font: 500 12px/1 var(--mono); padding: 6px 8px; border-radius: 4px; background: var(--amber-soft); color: var(--ink); }
.ca__preview { max-height: 260px; }
.ca__hid { display: inline-block; font: 600 10px/1.2 var(--mono); padding: 0 3px; margin: 0 1px; border-radius: 3px; background: var(--amber); color: #1B1A17; vertical-align: 1px; }
.ca__sp { background: var(--amber-soft); outline: 1px dashed var(--amber); }
`;

const PREVIEW_CHARS = 50_000;
const SPACE_SET = new Set(SPECIAL_SPACES.map((s) => s.code));
void HIDDEN;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const re = () => tool.refresh();
  const hidden = checkbox('Remove hidden characters', true, re);
  const spaces = checkbox('Normal spaces for non-breaking ones', true, re);
  const trailing = checkbox('Remove trailing spaces', true, re);
  const terminal = checkbox('Remove terminal indentation and borders', true, re);
  const blank = checkbox('Collapse extra blank lines', true, re);
  const ascii = checkbox('Dashes and ellipses to plain ASCII', false, re);
  const md = checkbox('Strip Markdown', false, re);
  const join = select([{ value: 'smart', label: 'Rejoin wrapped lines' }, { value: 'all', label: 'Join every paragraph' }, { value: 'keep', label: 'Keep line breaks' }], 'smart', re);
  const quotes = select([{ value: 'keep', label: 'Keep as they are' }, { value: 'straight', label: 'Straight " and \'' }, { value: 'curly', label: 'Curly (typographic)' }], 'keep', re);

  const foundWrap = h('div', { class: 'stack', style: 'gap:8px' });
  const tool = liveTool(root, ctx, {
    sample: SAMPLE,
    placeholder: 'Paste text from ChatGPT, Claude, a coding agent or a terminal.',
    options: opts(field('Line breaks', join), field('Quotes', quotes), hidden, spaces, trailing, terminal, blank, ascii, md),
    outputLabel: 'Clean text',
    downloadName: () => 'clean-text.txt',
    compute(text) {
      paintFound(text);
      if (!text) return { output: '' };
      const { text: out, report: r } = clean(text, {
        hidden: hidden.input.checked, spaces: spaces.input.checked, trailing: trailing.input.checked, terminal: terminal.input.checked,
        blankLines: blank.input.checked, ascii: ascii.input.checked, markdown: md.input.checked, join: join.value as JoinMode, quotes: quotes.value as QuoteMode,
      });
      const parts: string[] = [];
      if (r.hidden) parts.push(`${r.hidden} hidden ${r.hidden === 1 ? 'character' : 'characters'} removed`);
      if (r.spaces) parts.push(`${r.spaces} special ${r.spaces === 1 ? 'space' : 'spaces'} fixed`);
      if (r.joined) parts.push(`${r.joined} broken ${r.joined === 1 ? 'line' : 'lines'} rejoined`);
      if (r.trailing) parts.push(`${r.trailing} ${r.trailing === 1 ? 'line' : 'lines'} trimmed`);
      if (r.quotes) parts.push(`${r.quotes} ${r.quotes === 1 ? 'quote' : 'quotes'} changed`);
      if (r.ascii) parts.push(`${r.ascii} dashes or ellipses replaced`);
      if (r.terminal) parts.push('terminal layout removed');
      if (r.markdown) parts.push('Markdown stripped');
      return { output: out, status: parts.length ? `${parts.join(', ')}.` : 'Nothing needed fixing.' };
    },
  });

  function paintFound(text: string) {
    const { hidden: hid, spaces: sp } = scan(text);
    if (!hid.length && !sp.length) {
      foundWrap.replaceChildren(h('p', { class: 'muted', style: 'font-size:14px' }, text ? 'No hidden characters or special spaces found.' : 'Hidden characters you paste are listed here.'));
      return;
    }
    const chips = [...hid, ...sp].map((f) => h('span', { class: 'ca__chip', title: f.kind.name }, `${f.kind.name}: ${f.count}`));
    // Preview with every invisible character drawn as a small badge.
    const frag = document.createDocumentFragment();
    const chars = Array.from(text.slice(0, PREVIEW_CHARS));
    let buf = '';
    for (let i = 0; i < chars.length; i++) {
      const c = chars[i];
      const cp = c.codePointAt(0)!;
      if (cp >= 0x20 && cp < 0x7F || c === '\n' || c === '\t') { buf += c; continue; }
      const k = classify(c, chars[i - 1], chars[i + 1]);
      if (k) {
        frag.append(buf, h('span', { class: 'ca__hid', title: `${k.name} (U+${cp.toString(16).toUpperCase().padStart(4, '0')})` }, k.short)); buf = '';
        if (cp === 0x2028 || cp === 0x2029) buf += '\n';
      } else if (SPACE_SET.has(cp)) {
        frag.append(buf, h('span', { class: 'ca__sp', title: SPECIAL_SPACES.find((s) => s.code === cp)!.name }, ' ')); buf = '';
      } else buf += c;
    }
    frag.append(buf);
    const preview = h('div', { class: 'out ca__preview', role: 'region', 'aria-label': 'Your text with hidden characters marked', tabindex: '0' });
    preview.append(frag);
    foundWrap.replaceChildren(h('div', { class: 'ca__found', role: 'list', 'aria-label': 'Hidden characters found' }, chips.map((c) => { c.setAttribute('role', 'listitem'); return c; })), preview);
  }

  root.prepend(h('style', null, CSS));
  root.append(h('section', { class: 'stack', style: 'gap:8px', 'aria-label': 'Hidden characters' }, h('h2', { class: 'label' }, 'Found in your text'), foundWrap));
  tool.refresh();
}
