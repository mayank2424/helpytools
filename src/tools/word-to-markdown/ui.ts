import type { ToolContext } from '../../kit/types';
import { h, button, checkbox, segmented, dropZone, fileList, progress, copyButton, announce } from '../../kit/dom';
import { makeFile, renameExt } from '../../kit/files';
import { formatBytes } from '../../kit/format';
import { isAbort } from '../../kit/job';
import { textStyles, labelled, runDocx } from '../word-counter/text-ui';
import { htmlToMarkdown } from '../html-to-markdown/turndown';

type Out = 'md' | 'html' | 'txt';
const ACCEPT = ['.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
const MIME: Record<Out, string> = { md: 'text/markdown', html: 'text/html', txt: 'text/plain' };

export function mount(root: HTMLElement, ctx: ToolContext) {
  textStyles(root);
  let files: File[] = [];
  let out: Out = 'md';
  let ctrl: AbortController | null = null;
  let lastText = '';
  const prog = progress();
  const listSlot = h('div');
  const keepImg = checkbox('Keep images (as data URLs)', true);
  const outSeg = segmented('Output', [{ value: 'md', label: 'Markdown' }, { value: 'html', label: 'HTML' }, { value: 'txt', label: 'Plain text' }], out, (v) => { out = v as Out; keepImg.hidden = out === 'txt'; paint(); });
  const go = button('Convert', () => void run(), '', { disabled: true });
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  const previewOut = h('pre', { class: 'out', role: 'region', 'aria-label': 'Converted text of the first file', tabindex: '0' });
  const preview = h('div', { class: 'stack', hidden: true }, h('div', { class: 'tx__bar' }, h('span', { class: 'label' }, 'Preview of the first file'), copyButton(() => lastText)), previewOut);

  const drop = dropZone({
    accept: ACCEPT, multiple: true, label: 'Drop Word .docx files here',
    onFiles: (f) => { files = [...files, ...f]; ctx.error(null); paint(); },
    onReject: (bad) => ctx.error(`${bad[0].name} is not a Word .docx file. ${/\.doc$/i.test(bad[0].name) ? 'Older .doc files need to be saved as .docx first.' : 'This tool converts .docx documents.'}`),
  });
  const sample = button('Try an example', async () => {
    try {
      const { sampleDocx } = await import('./sample');
      files = [sampleDocx()]; ctx.error(null); paint(); void run();
    } catch (e) { ctx.error(String(e)); }
  }, 'ghost', { class: 'btn--sm' });

  function paint() {
    listSlot.replaceChildren(files.length ? fileList(files, (i) => { files.splice(i, 1); paint(); }) : '');
    go.disabled = !files.length;
    go.textContent = `Convert to ${out === 'md' ? 'Markdown' : out === 'html' ? 'HTML' : 'plain text'}`;
  }

  async function convertOne(f: File, signal: AbortSignal): Promise<{ text: string; images: number; warnings: number }> {
    if (out === 'txt') { const r = await runDocx(f, 'text', false, signal); return { text: r.text, images: 0, warnings: r.messages.length }; }
    const r = await runDocx(f, 'html', keepImg.input.checked, signal);
    if (out === 'html') return { text: r.text.replace(/<\/(p|h\d|ul|ol|table|li|tr)>/g, '</$1>\n') + '\n', images: keepImg.input.checked ? r.images : 0, warnings: r.messages.length };
    return { text: await htmlToMarkdown(r.text, { keepDataImages: keepImg.input.checked }), images: keepImg.input.checked ? r.images : 0, warnings: r.messages.length };
  }

  async function run() {
    ctx.reset();
    ctrl = new AbortController();
    go.disabled = true; cancel.hidden = false;
    const t0 = performance.now();
    const results: File[] = [];
    let images = 0;
    let warnings = 0;
    try {
      for (let i = 0; i < files.length; i++) {
        prog.set(i / files.length, `Converting ${files[i].name}`);
        const r = await convertOne(files[i], ctrl.signal);
        if (i === 0) { lastText = r.text; previewOut.textContent = r.text.length > 60_000 ? `${r.text.slice(0, 60_000)}\n\n(preview cut here; the download has everything)` : r.text; preview.hidden = false; }
        images += r.images; warnings += r.warnings;
        results.push(makeFile(r.text, renameExt(files[i].name, out), MIME[out]));
      }
      prog.set(1);
      ctx.emitResult({ files: results, summary: `Converted ${results.length} Word ${results.length === 1 ? 'document' : 'documents'}.` });
      ctx.statement({
        title: 'Word conversion',
        lines: [
          ...results.slice(0, 6).map((f, i) => ({ label: files[i].name, value: formatBytes(f.size) })),
          ...(images ? [{ label: 'Images kept', value: String(images) }] : []),
          ...(warnings ? [{ label: 'Notes', value: `${warnings} unsupported styles` }] : []),
        ],
        total: { label: out === 'md' ? 'MARKDOWN' : out === 'html' ? 'HTML' : 'TEXT', value: `${results.length} ${results.length === 1 ? 'file' : 'files'}` },
        note: `Converted with mammoth in ${Math.round(performance.now() - t0)} ms.`,
      });
      announce('Conversion finished.');
    } catch (e) {
      if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e));
    } finally { prog.hide(); cancel.hidden = true; go.disabled = !files.length; }
  }

  root.append(drop, h('div', { class: 'tx__bar' }, sample), listSlot, h('div', { class: 'tx__opts' }, labelled('Output', outSeg), keepImg), h('div', { class: 'row' }, go, cancel), prog.el, preview);
  if (ctx.initialFiles.length) { files = ctx.initialFiles.filter((f) => /\.docx$/i.test(f.name)); }
  paint();
}
