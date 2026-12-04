import type { ToolContext } from '../../kit/types';
import { h, segmented, field, select } from '../../kit/dom';
import { makeFile, renameExt } from '../../kit/files';
import { liveTool, opts, labelled, readTextFile } from '../word-counter/text-ui';
import { htmlToMarkdown, type MdOptions } from './turndown';

const SAMPLE = `<article>
  <h1>Release notes</h1>
  <p>Version <strong>2.4</strong> is out. Read the <a href="https://example.com/docs">full docs</a>.</p>
  <h2>What changed</h2>
  <ul>
    <li>Faster start-up</li>
    <li><del>Legacy sync</del> removed</li>
    <li><input type="checkbox" checked> Dark mode</li>
  </ul>
  <table>
    <thead><tr><th>Platform</th><th align="right">Size</th></tr></thead>
    <tbody><tr><td>macOS</td><td align="right">42 MB</td></tr><tr><td>Windows</td><td align="right">48 MB</td></tr></tbody>
  </table>
  <pre><code>npm install app@2.4</code></pre>
  <script>alert('removed')</script>
</article>`;

const ACCEPT = ['.html', '.htm', '.xhtml', 'text/html'];

export function mount(root: HTMLElement, ctx: ToolContext) {
  let headingStyle: MdOptions['headingStyle'] = 'atx';
  let fileName = 'page.html';
  let seq = 0;
  const re = () => tool.refresh();
  const hs = segmented('Headings', [{ value: 'atx', label: '# Heading' }, { value: 'setext', label: 'Underlined' }], 'atx', (v) => { headingStyle = v as MdOptions['headingStyle']; re(); });
  const bullet = select([{ value: '-', label: '- dash' }, { value: '*', label: '* asterisk' }, { value: '+', label: '+ plus' }], '-', re);
  const o = (): MdOptions => ({ headingStyle, bullet: bullet.value as MdOptions['bullet'] });
  const tool = liveTool(root, ctx, {
    sample: SAMPLE,
    accept: ACCEPT,
    inputLabel: 'HTML',
    outputLabel: 'Markdown',
    placeholder: 'Paste HTML here, or drop .html files.',
    options: opts(labelled('Headings', hs), field('List marker', bullet)),
    downloadName: () => renameExt(fileName, 'md'),
    downloadMime: 'text/markdown',
    multiple: true,
    onFile: (f) => { fileName = f.name; },
    onSample: () => { fileName = 'release-notes.html'; },
    async onFiles(files) {
      ctx.reset();
      const t0 = performance.now();
      try {
        const outs: File[] = [];
        for (const f of files) outs.push(makeFile(await htmlToMarkdown(await readTextFile(f), o()), renameExt(f.name, 'md'), 'text/markdown'));
        ctx.emitResult({ files: outs, summary: `Converted ${outs.length} HTML ${outs.length === 1 ? 'file' : 'files'} to Markdown.` });
        ctx.statement({ title: 'HTML to Markdown', lines: outs.slice(0, 8).map((f, i) => ({ label: files[i].name, value: `${(f.size / 1024).toFixed(1)} KB` })), total: { label: 'FILES', value: String(outs.length) }, note: `Took ${Math.round(performance.now() - t0)} ms.` });
      } catch (e) { ctx.error(e instanceof Error ? e.message : String(e)); }
    },
    compute(text) {
      const my = ++seq;
      if (!text.trim()) return { output: '' };
      htmlToMarkdown(text, o()).then((md) => { if (my === seq) tool.setOutput(md); })
        .catch((e) => { if (my === seq) tool.setStatus(`This HTML could not be converted: ${e instanceof Error ? e.message : String(e)}`, true); });
      return {};
    },
  });
  void h;
}
