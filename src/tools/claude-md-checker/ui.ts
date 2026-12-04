import type { ToolContext } from '../../kit/types';
import { h, button, textarea, field, debounce, announce } from '../../kit/dom';
import { formatBytes } from '../../kit/format';
import { css, cmdBlock, tag } from '../diskdebt/mackit';
import { lint, missingCheckCommand, LIMITS, type Finding } from './logic';
import { EXAMPLE } from './example';

const CSS = `
.cm-find { display: flex; flex-direction: column; gap: 8px; padding: 14px 16px; background: var(--card); border: 1px solid var(--rule); border-radius: 8px; }
.cm-find__head { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; }
.cm-find__title { font-weight: 600; }
.cm-find p { color: var(--ink-2); font-size: 15px; max-width: 72ch; }
.cm-lines { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font: 400 13px/1 var(--mono); color: var(--muted); }
.cm-lines button { min-height: 32px; min-width: 44px; padding: 0 8px; border: 1px solid var(--rule-strong); border-radius: 6px; background: var(--paper); color: var(--ink); font: 500 13px/1 var(--mono); cursor: pointer; }
.cm-lines button:hover { border-color: var(--ink); }
.cm-items { margin: 0; padding-left: 18px; font: 400 13.5px/1.6 var(--mono); color: var(--ink-2); word-break: break-word; }
.cm-ok { padding: 14px 16px; border-radius: 8px; background: var(--ok-soft); color: var(--ok); font-weight: 600; }
`;

const LEVEL: Record<Finding['severity'], ['keep' | 'look' | 'info', string]> = { problem: ['keep', 'Problem'], warn: ['look', 'Worth fixing'], info: ['info', 'Note'] };

export function mount(root: HTMLElement, ctx: ToolContext) {
  const area = textarea({ rows: 16, placeholder: 'Paste your CLAUDE.md or AGENTS.md here, or open the file.' });
  const fileIn = h('input', { type: 'file', accept: '.md,.markdown,.txt,text/markdown,text/plain', class: 'mk-hidden-input', 'aria-label': 'Open a Markdown file' }) as HTMLInputElement;
  const stats = h('div', { class: 'stat-row', 'aria-label': 'File stats' });
  const list = h('div', { class: 'stack', 'aria-live': 'polite' });
  let fileName = 'CLAUDE.md';

  async function open(f: File) {
    ctx.error(null);
    if (f.size > 2_000_000) { ctx.error(`${f.name} is ${formatBytes(f.size)}. An instructions file should be far smaller; pick CLAUDE.md or AGENTS.md.`); return; }
    const text = await f.text();
    if (text.includes('\u0000')) { ctx.error(`${f.name} is not a text file. Choose a Markdown file like CLAUDE.md or AGENTS.md.`); return; }
    fileName = f.name; area.value = text; run();
  }
  fileIn.addEventListener('change', () => { const f = fileIn.files?.[0]; fileIn.value = ''; if (f) open(f); });

  const jump = (n: number) => {
    const lines = area.value.split('\n');
    const start = lines.slice(0, n - 1).reduce((s, l) => s + l.length + 1, 0);
    area.focus(); area.setSelectionRange(start, start + (lines[n - 1]?.length || 0));
    const lh = parseFloat(getComputedStyle(area).lineHeight) || 21;
    area.scrollTop = Math.max(0, (n - 4) * lh);
  };

  const run = () => {
    const text = area.value;
    if (!text.trim()) { stats.replaceChildren(); list.replaceChildren(h('p', { class: 'muted' }, 'Findings appear here as you type.')); return; }
    const r = lint(text);
    const s = (label: string, v: string, attr: string) => h('div', { class: 'stat' }, h('span', null, label), h('b', { [`data-${attr}`]: '' }, v));
    stats.replaceChildren(s('Lines', r.stats.lines.toLocaleString('en-US'), 'lines'), s('Words', r.stats.words.toLocaleString('en-US'), 'words'),
      s('Tokens, about', r.stats.tokens.toLocaleString('en-US'), 'tokens'), s('Headings', String(r.stats.headings), 'headings'), s('Rules', String(r.stats.rules), 'rules'));
    const cards = r.findings.map((f) => {
      const [kind, label] = LEVEL[f.severity];
      return h('article', { class: 'cm-find', 'data-finding': f.id.replace(/-\d+(-\d+)?$/, '') },
        h('div', { class: 'cm-find__head' }, tag(kind, label), h('h3', { class: 'cm-find__title', style: 'font-size:16px' }, f.title)),
        h('p', null, f.detail),
        f.lines?.length ? h('div', { class: 'cm-lines' }, h('span', null, f.lines.length === 1 ? 'Line' : 'Lines'),
          f.lines.slice(0, 12).map((n) => h('button', { type: 'button', 'aria-label': `Go to line ${n}`, onclick: () => jump(n) }, String(n))),
          f.lines.length > 12 ? h('span', null, `and ${f.lines.length - 12} more`) : null) : null,
        f.items?.length ? h('ul', { class: 'cm-items' }, f.items.map((i) => h('li', null, i))) : null,
        f.id === 'paths' ? cmdBlock(missingCheckCommand(r.paths), 'Check they exist') : null);
    });
    const problems = r.findings.filter((f) => f.severity !== 'info').length;
    list.replaceChildren(
      problems ? h('p', { class: 'muted', 'data-summary': '' }, `${problems} to fix, ${r.findings.length - problems} ${r.findings.length - problems === 1 ? 'note' : 'notes'} in ${fileName}.`)
        : h('p', { class: 'cm-ok', 'data-summary': '' }, r.findings.length ? `Nothing to fix in ${fileName}. ${r.findings.length} ${r.findings.length === 1 ? 'note' : 'notes'} below.` : `Nothing to fix in ${fileName}.`),
      ...cards);
    announce(`${problems} to fix, ${r.findings.length - problems} notes.`);
  };
  const later = debounce(run, 250);
  area.addEventListener('input', later);

  root.append(css('claude-md-checker', CSS),
    h('div', { class: 'split' },
      h('div', { class: 'stack' },
        field('CLAUDE.md or AGENTS.md', area),
        h('div', { class: 'row' },
          h('span', { style: 'position:relative;display:inline-flex' }, button('Open a file', () => fileIn.click(), 'ghost'), fileIn),
          button('Try an example', () => { fileName = 'example CLAUDE.md'; area.value = EXAMPLE; run(); }, 'ghost')),
        h('p', { class: 'muted', style: 'font-size:13px' }, `Token counts are estimates at about 4 characters per token: the browser has no exact Claude tokenizer. Checks are heuristics: HelpyTools flags files over ${LIMITS.lines} lines, lines over ${LIMITS.lineChars} characters, repeated or opposite rules, vague wording, personal paths, secrets and links to check.`)),
      h('div', { class: 'stack' }, stats, list)));
  for (const f of ctx.initialFiles) { if (/\.(md|markdown|txt)$/i.test(f.name)) { open(f); break; } }
  run();
}
