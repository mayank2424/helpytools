import type { ToolContext } from '../../kit/types';
import { h, field, textarea, button, announce, debounce } from '../../kit/dom';
import { makeFile, renameExt } from '../../kit/files';
import { downloadFile } from '../../kit/download';
import { textStyles, fileButton, acceptDrops, readTextFile, acceptList } from '../word-counter/text-ui';
import { countWords } from '../word-counter/logic';
import { renderMarkdown, standalonePage, titleOf, PROSE_CSS } from '../markdown-to-html/render';
import { MD_SAMPLE } from '../markdown-to-html/ui';
import { wrap, prefixLines, heading, link, codeBlock, insertBlock, TABLE_TEMPLATE, type Edit } from './logic';

const KEY = 'helpytools:markdown-editor:draft';
const ACCEPT = ['.md', '.markdown', '.txt', 'text/markdown', 'text/plain'];
const CSS = `
.me__tools { display: flex; flex-wrap: wrap; gap: 6px; }
.me__tools .btn { min-width: 44px; min-height: 40px; padding: 0 10px; font-size: 14px; }
.me__panes { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 16px; align-items: stretch; }
.me__panes .textarea { min-height: 460px; height: 100%; }
.me__preview { min-height: 460px; max-height: 760px; overflow: auto; }
.me__foot { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.me__count { margin-left: auto; font: 400 13px/1.3 var(--mono); color: var(--muted); }
`;

const load = (): string => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
const save = (t: string) => { try { if (t) localStorage.setItem(KEY, t); else localStorage.removeItem(KEY); } catch { /* storage off */ } };

export function mount(root: HTMLElement, ctx: ToolContext) {
  textStyles(root, CSS + PROSE_CSS);
  let fileName = 'document.md';
  let seq = 0;
  const ed = textarea({ rows: 20, placeholder: 'Write Markdown here. # for headings, ** for bold, - for lists.', spellcheck: 'true' });
  ed.value = load();
  const preview = h('div', { class: 'panel md-prose me__preview', role: 'region', 'aria-label': 'Preview', tabindex: '0' });
  const count = h('span', { class: 'me__count', role: 'status' });

  const paint = () => {
    const text = ed.value;
    const words = countWords(text);
    count.textContent = `${words.toLocaleString('en-US')} ${words === 1 ? 'word' : 'words'} · ${text.length.toLocaleString('en-US')} characters`;
    save(text);
    const my = ++seq;
    if (!text.trim()) { preview.replaceChildren(h('p', { class: 'muted' }, 'The preview appears here.')); return; }
    renderMarkdown(text, { blockRemote: true, headingIds: true }).then((html) => { if (my === seq) preview.innerHTML = html; }).catch((e) => ctx.error(String(e)));
  };
  const schedule = debounce(paint, 120);
  ed.addEventListener('input', schedule);

  const apply = (fn: (t: string, s: number, e: number) => Edit) => {
    const r = fn(ed.value, ed.selectionStart, ed.selectionEnd);
    ed.focus();
    ed.setSelectionRange(0, ed.value.length);
    // execCommand keeps the browser's undo history; fall back to setting the value.
    const ok = typeof document.execCommand === 'function' && document.execCommand('insertText', false, r.text);
    if (!ok || ed.value !== r.text) ed.value = r.text;
    ed.setSelectionRange(r.start, r.end);
    paint();
  };
  const tb = (label: string, aria: string, fn: (t: string, s: number, e: number) => Edit, shortcut?: string) =>
    button(label, () => apply(fn), 'ghost', { 'aria-label': aria, title: shortcut ? `${aria} (${shortcut})` : aria, 'aria-keyshortcuts': shortcut ? shortcut.replace('Cmd or Ctrl', 'Control') : undefined });

  const toolbar = h('div', { class: 'me__tools', role: 'toolbar', 'aria-label': 'Formatting' },
    tb('B', 'Bold', (t, s, e) => wrap(t, s, e, '**', '**', 'bold text'), 'Cmd or Ctrl+B'),
    tb('I', 'Italic', (t, s, e) => wrap(t, s, e, '*', '*', 'italic text'), 'Cmd or Ctrl+I'),
    tb('S', 'Strikethrough', (t, s, e) => wrap(t, s, e, '~~')),
    tb('H1', 'Heading 1', (t, s, e) => heading(t, s, e, 1)),
    tb('H2', 'Heading 2', (t, s, e) => heading(t, s, e, 2)),
    tb('H3', 'Heading 3', (t, s, e) => heading(t, s, e, 3)),
    tb('Link', 'Link', link, 'Cmd or Ctrl+K'),
    tb('Code', 'Code', codeBlock),
    tb('List', 'Bulleted list', (t, s, e) => prefixLines(t, s, e, '- ')),
    tb('1.', 'Numbered list', (t, s, e) => prefixLines(t, s, e, (i) => `${i + 1}. `)),
    tb('Task', 'Task list', (t, s, e) => prefixLines(t, s, e, '- [ ] ')),
    tb('Quote', 'Quote', (t, s, e) => prefixLines(t, s, e, '> ')),
    tb('Table', 'Table', (t, s, e) => insertBlock(t, s, e, TABLE_TEMPLATE, 2, 8)),
    tb('Rule', 'Horizontal rule', (t, s, e) => insertBlock(t, s, e, '---')),
  );
  ed.addEventListener('keydown', (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'b') { e.preventDefault(); apply((t, s, en) => wrap(t, s, en, '**', '**', 'bold text')); }
    else if (k === 'i') { e.preventDefault(); apply((t, s, en) => wrap(t, s, en, '*', '*', 'italic text')); }
    else if (k === 'k') { e.preventDefault(); apply(link); }
  });

  const openFiles = async (files: File[]) => {
    ctx.error(null);
    try { ed.value = await readTextFile(files[0]); fileName = files[0].name; paint(); announce(`Opened ${files[0].name}.`); }
    catch (e) { ctx.error(e instanceof Error ? e.message : String(e)); }
  };
  const reject = (bad: File[]) => ctx.error(`${bad[0].name} is not a Markdown or text file. This editor opens ${acceptList(ACCEPT)} files.`);
  acceptDrops(ed, { accept: ACCEPT, onFiles: openFiles, onReject: reject });

  const dlMd = button('Download .md', () => downloadFile(makeFile(ed.value, renameExt(fileName, 'md'), 'text/markdown')), '', { class: 'btn--sm' });
  const dlHtml = button('Download .html', async () => {
    const body = await renderMarkdown(ed.value, { headingIds: true });
    downloadFile(makeFile(standalonePage(titleOf(ed.value, 'Document'), body), renameExt(fileName, 'html'), 'text/html'));
  }, 'ghost', { class: 'btn--sm' });
  const copyHtml = button('Copy HTML', async () => {
    const { copyText } = await import('../../kit/download');
    const ok = await copyText(await renderMarkdown(ed.value, { headingIds: true }));
    copyHtml.textContent = ok ? 'Copied' : 'Copy not allowed here';
    setTimeout(() => (copyHtml.textContent = 'Copy HTML'), 1400);
  }, 'ghost', { class: 'btn--sm' });
  const sample = button('Try an example', () => { ed.value = MD_SAMPLE; fileName = 'weekend-trip.md'; paint(); announce('Example loaded.'); }, 'ghost', { class: 'btn--sm' });
  const clear = button('Clear', () => { ed.value = ''; fileName = 'document.md'; paint(); ed.focus(); }, 'ghost', { class: 'btn--sm' });

  root.append(
    toolbar,
    h('div', { class: 'me__panes' }, field('Markdown', ed), h('div', { class: 'field' }, h('span', { class: 'label' }, 'Preview'), preview)),
    h('div', { class: 'me__foot' }, sample, fileButton({ accept: ACCEPT, onFiles: openFiles, onReject: reject }), clear, count),
    h('div', { class: 'me__foot' }, dlMd, dlHtml, copyHtml),
    h('p', { class: 'muted', style: 'font-size:13px' }, 'Your draft is kept in this browser only. Images from other websites are not loaded in the preview.'),
  );
  if (ctx.initialFiles.length) void openFiles(ctx.initialFiles);
  else paint();
}
