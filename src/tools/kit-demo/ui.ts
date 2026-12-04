import type { ToolContext } from '../../kit/types';
import { h, dropZone, fileList, button, progress } from '../../kit/dom';
import { makeFile, renameExt } from '../../kit/files';
import { runJob, isAbort } from '../../kit/job';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let files: File[] = [...ctx.initialFiles];
  const listSlot = h('div');
  const prog = progress();
  let ctrl: AbortController | null = null;
  const go = button('Uppercase', () => run(), '', { disabled: !files.length });
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  const drop = dropZone({
    accept: ctx.meta.accepts, multiple: true, label: 'Drop text files here',
    onFiles: (f) => { files = [...files, ...f]; ctx.error(null); paint(); },
    onReject: (bad) => ctx.error(`${bad[0].name} is not a text file. This tool opens .txt files.`),
  });
  const paint = () => {
    listSlot.replaceChildren(files.length ? fileList(files, (i) => { files.splice(i, 1); paint(); }) : '');
    go.disabled = !files.length;
  };
  async function run() {
    ctx.reset();
    ctrl = new AbortController(); cancel.hidden = false; go.disabled = true;
    const t0 = performance.now();
    try {
      const texts = await Promise.all(files.map((f) => f.text()));
      const out = await runJob<string[]>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), texts, { signal: ctrl.signal, onProgress: (p) => prog.set(p, 'Uppercasing') });
      const results = out.map((t, i) => makeFile(t, renameExt(files[i].name, 'txt', '-upper'), 'text/plain'));
      ctx.emitResult({ files: results, summary: `Uppercased ${results.length} ${results.length === 1 ? 'file' : 'files'}.` });
      ctx.statement({ title: 'Uppercase statement', lines: files.map((f) => ({ label: f.name, value: 'done' })), total: { label: 'FILES', value: String(files.length) }, note: `Took ${Math.round(performance.now() - t0)} ms.` });
    } catch (e) {
      if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e));
    } finally { prog.hide(); cancel.hidden = true; go.disabled = !files.length; }
  }
  root.append(drop, listSlot, h('div', { class: 'row' }, go, cancel), prog.el);
  paint();
}
