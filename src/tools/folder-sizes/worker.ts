import { expose } from '../../kit/worker-side';
import { TreeBuilder, newDir, finalize, type DirNode } from './logic';

export type WalkInput =
  | { kind: 'handle'; handle: unknown }
  | { kind: 'list'; name: string; paths: string[]; sizes: number[] };

export interface WalkOutput { root: DirNode; skipped: number; ms: number }

interface FsHandle { kind: 'file' | 'directory'; name: string; getFile(): Promise<File>; values(): AsyncIterable<FsHandle> }

expose<WalkInput, WalkOutput>(async (input, progress) => {
  const t0 = performance.now();
  let skipped = 0;
  if (input.kind === 'list') {
    const b = new TreeBuilder(input.name);
    const n = input.paths.length;
    for (let i = 0; i < n; i++) {
      b.add(input.paths[i], input.sizes[i]);
      if (i % 20000 === 0) progress(i / n, `Adding up ${i.toLocaleString('en-US')} of ${n.toLocaleString('en-US')} files`);
    }
    return { root: b.finish(), skipped, ms: performance.now() - t0 };
  }
  const top = input.handle as FsHandle;
  let seen = 0, bytes = 0;
  const walk = async (dir: FsHandle, node: DirNode) => {
    let it: AsyncIterable<FsHandle>;
    try { it = dir.values(); } catch { skipped++; return; }
    try {
      for await (const entry of it) {
        if (entry.kind === 'file') {
          try { const f = await entry.getFile(); node.own += f.size; node.ownFiles++; bytes += f.size; } catch { skipped++; }
          if (++seen % 1000 === 0) progress(-1, `${seen.toLocaleString('en-US')} files, ${(bytes / 1e9).toFixed(2)} GB so far`);
        } else {
          const child = newDir(entry.name);
          node.children.push(child);
          await walk(entry, child);
        }
      }
    } catch { skipped++; }
  };
  const root = newDir(top.name);
  await walk(top, root);
  return { root: finalize(root), skipped, ms: performance.now() - t0 };
});
