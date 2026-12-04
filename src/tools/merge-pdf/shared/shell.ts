/**
 * The common frame for the PDF tools: drop zone, chosen files, an options slot, the action button with Cancel and
 * progress, and error handling. Each tool fills in `options` and `run`.
 */
import type { ToolContext } from '../../../kit/types';
import { h, dropZone, fileList, button, progress, announce } from '../../../kit/dom';
import { isAbort } from '../../../kit/job';
import { formatDuration } from '../../../kit/format';
import { msg, errText } from './errors';
import { ensurePdfCss } from './css';

export interface JobHandle {
  signal: AbortSignal;
  progress(p: number, label?: string): void;
  busy(label?: string): void;
  /** Milliseconds since the run started. */
  elapsed(): number;
}

export interface ShellOptions {
  root: HTMLElement;
  ctx: ToolContext;
  multiple: boolean;
  dropLabel: string;
  dropHint?: string;
  actionLabel: string;
  /** What a rejected file should be called in the error, default "a PDF". */
  rejectMessage?: (name: string) => string;
  accept?: string[];
  /** Hide the plain file list (the tool shows its own). */
  hideList?: boolean;
  /** Called after the files change. Throwing shows the message and removes the bad file. */
  onFiles?(files: File[], added: File[]): void | Promise<void>;
  validate?(files: File[]): string | null;
  run(files: File[], job: JobHandle): Promise<void>;
}

export interface Shell {
  files(): File[];
  setFiles(files: File[]): void;
  /** Panel shown under the files once there is at least one; put your options here. */
  options: HTMLElement;
  /** Extra area right above the action row (previews and the like). */
  stage: HTMLElement;
  actions: HTMLElement;
  go: HTMLButtonElement;
  refresh(): void;
  runNow(): Promise<void>;
}

export function pdfShell(o: ShellOptions): Shell {
  ensurePdfCss();
  const { ctx } = o;
  let files: File[] = [];
  const listSlot = h('div');
  const prog = progress();
  let ctrl: AbortController | null = null;
  let running = false;
  const go = button(o.actionLabel, () => void runNow(), '', { disabled: true, 'data-pdf-go': '' });
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  const actions = h('div', { class: 'row' }, go, cancel);
  const options = h('div', { class: 'stack', hidden: true });
  const stage = h('div', { class: 'stack', hidden: true });
  const reject = o.rejectMessage || msg.notPdf;
  const drop = dropZone({
    accept: o.accept || ctx.meta.accepts, multiple: o.multiple, label: o.dropLabel, hint: o.dropHint,
    onFiles: (f) => { ctx.error(null); void add(f); },
    onReject: (bad) => ctx.error(reject(bad[0].name)),
  });

  // Reading a new file (page count, thumbnails) can take a moment. A run waits for it, so a quick click on the
  // action button never sees a half-read file.
  let reading: Promise<void> = Promise.resolve();
  function add(added: File[]) {
    reading = reading.then(() => addNow(added));
    return reading;
  }
  async function addNow(added: File[]) {
    const next = o.multiple ? [...files, ...added] : added.slice(0, 1);
    files = next;
    paint();
    if (o.onFiles) {
      try { await o.onFiles(files, added); }
      catch (e) {
        ctx.error(errText(e));
        files = files.filter((f) => !added.includes(f));
        paint();
        if (o.onFiles && files.length) { try { await o.onFiles(files, []); } catch { /* already reported */ } }
      }
    }
    refresh();
  }

  function paint() {
    const any = files.length > 0;
    drop.hidden = !o.multiple && any;
    listSlot.replaceChildren(!o.hideList && any ? fileList(files, (i) => {
      files.splice(i, 1); ctx.reset(); paint(); void o.onFiles?.(files, []); refresh();
    }) : '');
    options.hidden = !any;
    stage.hidden = !any;
    refresh();
  }

  function refresh() {
    go.disabled = running || !files.length;
  }

  async function runNow() {
    if (running || !files.length) return;
    await reading;
    if (running || !files.length) return;
    const problem = o.validate?.(files);
    if (problem) { ctx.error(problem); return; }
    ctx.reset();
    ctrl = new AbortController();
    running = true; cancel.hidden = false; refresh();
    const t0 = performance.now();
    const job: JobHandle = {
      signal: ctrl.signal,
      progress: (p, label) => prog.set(p, label),
      busy: (label) => prog.busy(label),
      elapsed: () => performance.now() - t0,
    };
    try {
      prog.busy('Working');
      await o.run(files, job);
    } catch (e) {
      if (isAbort(e)) announce('Cancelled.');
      else ctx.error(errText(e));
    } finally {
      running = false; prog.hide(); cancel.hidden = true; ctrl = null; refresh();
    }
  }

  o.root.append(drop, listSlot, options, stage, actions, prog.el);
  paint();
  if (ctx.initialFiles.length) {
    const ok = ctx.initialFiles.filter((f) => (o.accept || ctx.meta.accepts || []).length === 0 || matches(f, o.accept || ctx.meta.accepts!));
    // Deferred so the tool has its Shell handle before onFiles runs.
    if (ok.length) queueMicrotask(() => void add(o.multiple ? ok : ok.slice(0, 1)));
  }
  return { files: () => files, setFiles: (f) => { files = f; paint(); }, options, stage, actions, go, refresh, runNow };
}

function matches(f: File, accepts: string[]): boolean {
  const name = f.name.toLowerCase();
  return accepts.some((a) => (a.startsWith('.') ? name.endsWith(a) : a.endsWith('/*') ? f.type.startsWith(a.slice(0, -1)) : f.type === a || (a === 'application/pdf' && name.endsWith('.pdf'))));
}

/** Took 1.2 s. */
export const tookNote = (ms: number) => `Took ${formatDuration(ms)}.`;
