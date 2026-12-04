/** Folder sizes: build a size tree from file paths and find rebuildable folders. No DOM. */

/** Folder names that developer tools usually rebuild by themselves. */
export const HEAVY_NAMES = ['node_modules', '.venv', 'venv', 'target', 'build', 'dist', 'DerivedData', '.next', 'Pods', '.gradle'] as const;
const HEAVY = new Set<string>(HEAVY_NAMES);
export const isHeavy = (name: string) => HEAVY.has(name);

export const HEAVY_WHAT: Record<string, string> = {
  node_modules: 'npm, pnpm, Yarn or Bun packages. Rebuilt by an install.',
  '.venv': 'A Python virtual environment. Rebuilt from your requirements or lock file.',
  venv: 'A Python virtual environment. Rebuilt from your requirements or lock file.',
  target: 'Usually Rust (Cargo) or Maven build output.',
  build: 'Build output of many tools (Gradle, CMake, Flutter and others). Check it is not hand-written source first.',
  dist: 'Bundled or packaged output, rebuilt by your build script.',
  DerivedData: 'Xcode build products, indexes and logs.',
  '.next': 'Next.js build output and cache.',
  Pods: 'CocoaPods dependencies. Rebuilt by pod install.',
  '.gradle': 'Gradle caches for a project.',
};

export interface DirNode {
  name: string;
  /** Total bytes, including every file below. */
  size: number;
  /** Files directly or indirectly inside. */
  files: number;
  /** Bytes of files directly in this folder (not in subfolders). */
  own: number;
  ownFiles: number;
  children: DirNode[];
  heavy?: boolean;
  /** Children cut from the list to keep the tree small. */
  more?: { count: number; size: number };
}

export const newDir = (name: string): DirNode => ({ name, size: 0, files: 0, own: 0, ownFiles: 0, children: [] });

/** Builds a tree from relative paths ("root/a/b.txt") and sizes. The first segment is the root folder. */
export class TreeBuilder {
  readonly root: DirNode;
  private index = new Map<string, DirNode>();
  constructor(rootName: string) { this.root = newDir(rootName); this.index.set('', this.root); }

  add(path: string, size: number) {
    const parts = path.split('/').filter(Boolean);
    // Drop the root folder name when it is the first segment (webkitRelativePath always starts with it).
    if (parts.length > 1 && parts[0] === this.root.name) parts.shift();
    let node = this.root;
    let key = '';
    for (let i = 0; i < parts.length - 1; i++) {
      key += `/${parts[i]}`;
      let next = this.index.get(key);
      if (!next) { next = newDir(parts[i]); node.children.push(next); this.index.set(key, next); }
      node = next;
    }
    node.own += size; node.ownFiles += 1;
  }

  /** Total sizes bottom up, sort children, cut long child lists. */
  finish(maxChildren = 200): DirNode { return finalize(this.root, maxChildren); }
}

export function finalize(node: DirNode, maxChildren = 200): DirNode {
  let size = node.own, files = node.ownFiles;
  for (const c of node.children) { finalize(c, maxChildren); size += c.size; files += c.files; }
  node.size = size; node.files = files;
  if (isHeavy(node.name)) node.heavy = true;
  node.children.sort((a, b) => b.size - a.size || a.name.localeCompare(b.name));
  if (node.children.length > maxChildren) {
    const cut = node.children.slice(maxChildren);
    node.more = { count: cut.length, size: cut.reduce((n, c) => n + c.size, 0) };
    node.children = node.children.slice(0, maxChildren);
  }
  return node;
}

export function countDirs(node: DirNode): number {
  return node.children.reduce((n, c) => n + 1 + countDirs(c), 0) + (node.more?.count || 0);
}

export interface HeavyHit { path: string; name: string; size: number; files: number }

/** Outermost rebuildable folders (a node_modules inside node_modules is not listed twice), biggest first. */
export function findHeavy(root: DirNode): HeavyHit[] {
  const out: HeavyHit[] = [];
  const walk = (n: DirNode, path: string) => {
    for (const c of n.children) {
      const p = path ? `${path}/${c.name}` : c.name;
      if (c.heavy) out.push({ path: p, name: c.name, size: c.size, files: c.files });
      else walk(c, p);
    }
  };
  walk(root, '');
  return out.sort((a, b) => b.size - a.size || a.path.localeCompare(b.path));
}

/** Rows to draw for one folder: subfolders plus a "files here" row, each with a share of the total. */
export function rowsFor(node: DirNode): { name: string; size: number; share: number; kind: 'dir' | 'files' | 'more'; heavy: boolean; node?: DirNode }[] {
  const total = node.size || 1;
  const rows: ReturnType<typeof rowsFor> = node.children.map((c) => ({ name: c.name, size: c.size, share: c.size / total, kind: 'dir' as const, heavy: !!c.heavy, node: c }));
  if (node.more) rows.push({ name: `${node.more.count} smaller folders`, size: node.more.size, share: node.more.size / total, kind: 'more', heavy: false });
  if (node.ownFiles) rows.push({ name: `${node.ownFiles} ${node.ownFiles === 1 ? 'file' : 'files'} in this folder`, size: node.own, share: node.own / total, kind: 'files', heavy: false });
  return rows.sort((a, b) => b.size - a.size);
}
