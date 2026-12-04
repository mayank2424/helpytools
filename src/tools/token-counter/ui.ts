import type { ToolContext } from '../../kit/types';
import { h, announce, debounce } from '../../kit/dom';
import { textInput, loadTextFile } from '../json-formatter/devkit';
import { css, tokenizerPicker, tokenizerInfo, countTokens, tokenPieces, TOKENIZERS } from './aikit';
import { countWords, countChars, countLines, num, showPiece, type Piece } from './logic';

const EXAMPLE = `You are a careful assistant. Summarise the report below in three bullet points.

Quarterly revenue rose 12% to $4.2M, driven by the new Pro plan. Churn fell from 3.1% to 2.4%.
Emoji and other scripts cost more tokens: \u{1F44B} こんにちは नमस्ते

function add(a, b) { return a + b; }`;

const LIMIT = 3000;

const CSS = `
.tc-view { font: 400 14px/1.9 var(--mono); background: var(--paper-2); border: 1px solid var(--rule); border-radius: 8px; padding: 12px 14px; white-space: pre-wrap; word-break: break-word; max-height: 480px; overflow: auto; }
.tc-view span { border-radius: 3px; padding: 1px 0; }
.tc-view span:nth-child(4n+1) { background: var(--amber-soft); }
.tc-view span:nth-child(4n+2) { background: var(--ok-soft); }
.tc-view span:nth-child(4n+3) { background: var(--err-soft); }
.tc-view span:nth-child(4n+4) { background: var(--card); box-shadow: inset 0 0 0 1px var(--rule-strong); }
`;

/** PRESET keys: `tokenizer` (a TOKENIZERS id, the starting tokenizer; a real one asks to download before counting). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  let seq = 0;
  const onError = (m: string) => ctx.error(m);
  const input = textInput('Text', {
    rows: 14, placeholder: 'Paste text here, or open a text file.', example: () => EXAMPLE, onInput: () => later(),
    openFile: { accept: meta(), onError },
  });
  const stats = h('div', { class: 'stat-row', role: 'group', 'aria-label': 'Counts' });
  const view = h('div', { class: 'tc-view', role: 'region', 'aria-label': 'Coloured token view', tabindex: '0', hidden: true });
  const viewNote = h('p', { class: 'ai-note' });
  const picker = tokenizerPicker(() => run(), TOKENIZERS.some((t) => t.id === ctx.preset.tokenizer) ? String(ctx.preset.tokenizer) : 'estimate');

  const stat = (label: string, v: string, key: string) => h('div', { class: 'stat' }, h('span', null, label), h('b', { [`data-${key}`]: '' }, v));

  async function run() {
    ctx.error(null);
    const my = ++seq;
    const text = input.area.value;
    const model = picker.get();
    const info = tokenizerInfo(model);
    const base = [stat('Characters', num(countChars(text)), 'chars'), stat('Words', num(countWords(text)), 'words'), stat('Lines', num(countLines(text)), 'lines')];
    if (!picker.isReady()) { stats.replaceChildren(stat('Tokens', 'waiting', 'tokens'), ...base); return; }
    try {
      let total: number;
      let pieces: Piece[] | null = null;
      if (model === 'estimate' || !text) {
        total = (await countTokens(model, [text]))[0];
      } else {
        const r = await tokenPieces(model, text, LIMIT);
        total = r.total; pieces = r.pieces;
      }
      if (my !== seq) return;
      const label = model === 'estimate' ? 'Tokens, estimated' : `Tokens, ${info.short}`;
      stats.replaceChildren(stat(label, num(total), 'tokens'), ...base,
        stat('Characters per token', total ? (countChars(text) / total).toFixed(2) : '0', 'ratio'));
      if (pieces && pieces.length) {
        view.hidden = false;
        view.replaceChildren(...pieces.map((p) => h('span', { title: p.n > 1 ? `${p.n} tokens` : '1 token' }, showPiece(p.text))));
        viewNote.textContent = total > LIMIT ? `Showing the first ${num(LIMIT)} of ${num(total)} tokens. Each coloured block is one token (hover to see when a character needs more than one).` : 'Each coloured block is one token. Hover a block to see when a character needs more than one token.';
      } else {
        view.hidden = true;
        viewNote.textContent = model === 'estimate' ? 'Pick a real tokenizer to see where each token starts and ends.' : '';
      }
      announce(`${num(total)} tokens.`);
    } catch (e) {
      if (my === seq) ctx.error(`Counting failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  const later = debounce(run, 200);

  root.append(css('token-counter', CSS),
    h('div', { class: 'split' },
      h('div', { class: 'stack' }, input.el),
      h('div', { class: 'stack' }, picker.el, stats, viewNote, view)));
  const first = ctx.initialFiles[0];
  if (first) loadTextFile(first, (v) => { input.area.value = v; run(); }, onError);
  run();
}

function meta() { return ['.txt', '.md', '.markdown', '.json', '.jsonl', '.csv', '.tsv', '.html', '.xml', '.yaml', '.yml', '.js', '.ts', '.py', 'text/plain', 'text/markdown', 'application/json']; }
