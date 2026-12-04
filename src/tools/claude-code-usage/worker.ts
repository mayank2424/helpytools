import { expose } from '../../kit/worker-side';
import { UsageAggregator, type UsageResult } from './logic';

export type UsageInput =
  | { kind: 'handle'; handle: unknown }
  | { kind: 'files'; files: File[]; paths: string[] };

export interface UsageOutput { result: UsageResult; folderBytes: number; fileCount: number; logFiles: number; logBytes: number; ms: number }

interface FsHandle { kind: 'file' | 'directory'; name: string; getFile(): Promise<File>; values(): AsyncIterable<FsHandle> }

async function listHandle(dir: FsHandle, prefix: string, out: { file: File; path: string }[], onCount: (n: number) => void) {
  for await (const e of dir.values()) {
    const path = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.kind === 'file') { try { out.push({ file: await e.getFile(), path }); } catch { /* unreadable */ } if (out.length % 500 === 0) onCount(out.length); }
    else await listHandle(e, path, out, onCount);
  }
}

expose<UsageInput, UsageOutput>(async (input, progress) => {
  const t0 = performance.now();
  let files: { file: File; path: string }[] = [];
  if (input.kind === 'handle') {
    progress(-1, 'Listing files');
    await listHandle(input.handle as FsHandle, '', files, (n) => progress(-1, `Listing files: ${n.toLocaleString('en-US')}`));
  } else files = input.files.map((f, i) => ({ file: f, path: input.paths[i] || f.name }));

  const folderBytes = files.reduce((n, f) => n + f.file.size, 0);
  const logs = files.filter((f) => f.path.toLowerCase().endsWith('.jsonl'));
  const logBytes = logs.reduce((n, f) => n + f.file.size, 0);
  const agg = new UsageAggregator();
  let done = 0;
  let last = 0;
  for (const { file, path } of logs) {
    const parts = path.split('/');
    // In ~/.claude/projects/<project>/<session>.jsonl the project folder is the segment before the file name
    // (or two before, for subagent logs in <project>/<session>/subagents/).
    const folder = parts.length >= 2 ? parts[parts.length >= 4 && parts[parts.length - 2] === 'subagents' ? parts.length - 4 : parts.length - 2] : '';
    const reader = file.stream().pipeThrough(new TextDecoderStream()).getReader();
    // Pieces of a line that spans chunks (tool output lines can be megabytes long).
    let pending: string[] = [];
    for (;;) {
      const { done: end, value } = await reader.read();
      if (end) break;
      done += value.length;
      const nl = value.indexOf('\n');
      if (nl === -1) { pending.push(value); continue; }
      const lines = value.split('\n');
      lines[0] = pending.join('') + lines[0];
      pending = [lines.pop() || ''];
      for (const l of lines) agg.addLine(l, folder);
      const now = performance.now();
      if (now - last > 120) { last = now; progress(logBytes ? Math.min(1, done / logBytes) : 1, `Reading ${logs.length.toLocaleString('en-US')} session logs`); }
    }
    const tail = pending.join('');
    if (tail) agg.addLine(tail, folder);
  }
  return { result: agg.result(), folderBytes, fileCount: files.length, logFiles: logs.length, logBytes, ms: performance.now() - t0 };
});
