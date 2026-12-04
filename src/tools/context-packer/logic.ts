/** Context packer logic (no DOM): .gitignore matching, file planning, tree and output building. */

export interface Rule { neg: boolean; dirOnly: boolean; re: RegExp; base: string }

/** Escape a regex special character. */
const esc = (c: string) => c.replace(/[.+^${}()|\\]/g, '\\$&');

/** Convert one gitignore glob (already stripped of leading "/" and trailing "/") to a regex source. */
export function globToRe(glob: string): string {
  let out = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') {
        const prevSlash = i === 0 || glob[i - 1] === '/';
        const nextSlash = glob[i + 2] === '/' || i + 2 === glob.length;
        if (prevSlash && nextSlash) {
          if (glob[i + 2] === '/') { out += '(?:.*/)?'; i += 2; } else { out += '.*'; i += 1; }
          continue;
        }
        out += '[^/]*'; i += 1; continue;
      }
      out += '[^/]*';
    } else if (c === '?') out += '[^/]';
    else if (c === '[') {
      const end = glob.indexOf(']', i + 1);
      if (end < 0) { out += '\\['; continue; }
      let cls = glob.slice(i + 1, end).replace(/\\/g, '\\\\');
      if (cls.startsWith('!')) cls = '^' + cls.slice(1);
      out += `[${cls}]`; i = end;
    } else if (c === '\\' && i + 1 < glob.length) { out += esc(glob[i + 1]); i++; }
    else out += esc(c);
  }
  return out;
}

/** Parse a .gitignore file. `base` is the folder it lives in, relative to the root ("" for the root). */
export function parseGitignore(text: string, base = ''): Rule[] {
  const rules: Rule[] = [];
  for (let line of text.split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue;
    line = line.replace(/(?<!\\)\s+$/, '');
    if (!line) continue;
    let neg = false;
    if (line.startsWith('!')) { neg = true; line = line.slice(1); }
    else if (line.startsWith('\\!') || line.startsWith('\\#')) line = line.slice(1);
    let dirOnly = false;
    if (line.endsWith('/')) { dirOnly = true; line = line.slice(0, -1); }
    if (!line) continue;
    const anchored = line.includes('/');
    if (line.startsWith('/')) line = line.slice(1);
    const src = (anchored ? '' : '(?:.*/)?') + globToRe(line);
    rules.push({ neg, dirOnly, re: new RegExp(`^${src}$`), base });
  }
  return rules;
}

/** Last matching rule wins. Returns true (ignored), false (re-included) or null (no rule matched). */
function matchRules(rules: Rule[], path: string, isDir: boolean): boolean | null {
  let res: boolean | null = null;
  for (const r of rules) {
    if (r.dirOnly && !isDir) continue;
    let rel = path;
    if (r.base) { if (!path.startsWith(r.base + '/')) continue; rel = path.slice(r.base.length + 1); }
    if (r.re.test(rel)) res = !r.neg;
  }
  return res;
}

/** True when `path` (a file, relative to the root) is ignored. A file inside an ignored folder stays ignored. */
export function isIgnored(rules: Rule[], path: string): boolean {
  const parts = path.split('/');
  for (let i = 1; i < parts.length; i++) {
    if (matchRules(rules, parts.slice(0, i).join('/'), true)) return true;
  }
  return matchRules(rules, path, false) === true;
}

export const LOCKFILES = new Set(['package-lock.json', 'npm-shrinkwrap.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lockb', 'bun.lock', 'Cargo.lock', 'poetry.lock', 'Pipfile.lock', 'uv.lock', 'Gemfile.lock', 'composer.lock', 'go.sum', 'mix.lock', 'pubspec.lock', 'Podfile.lock', 'packages.lock.json', 'flake.lock']);

export const ALWAYS_SKIP_DIRS = new Set(['.git', 'node_modules', '.hg', '.svn']);

export const BINARY_EXT = new Set(('png jpg jpeg gif webp avif heic bmp ico icns tif tiff psd ai sketch fig pdf zip gz tgz bz2 xz 7z rar zst tar jar war ' +
  'mp3 wav flac ogg m4a aac opus mp4 mov mkv webm avi wmv flv woff woff2 ttf otf eot exe dll so dylib a o obj class pyc pyo wasm ' +
  'bin dat db sqlite sqlite3 parquet npy npz pt pth onnx safetensors ckpt h5 doc docx xls xlsx ppt pptx key numbers pages dmg iso img DS_Store').split(' '));

export const extOf = (p: string) => { const n = p.split('/').pop() || ''; const i = n.lastIndexOf('.'); return i > 0 ? n.slice(i + 1).toLowerCase() : n.startsWith('.') ? n.slice(1) : ''; };

export interface Entry { path: string; size: number }
export interface PlanOpts { gitignore: boolean; lockfiles: boolean; maxBytes: number; extra: string }
export interface Plan { include: string[]; skipped: { path: string; reason: string }[] }

/** Decide which files go in. `ignores` maps a folder ("" for root) to its .gitignore text. */
export function planFiles(entries: Entry[], ignores: Record<string, string>, opts: PlanOpts): Plan {
  const rules: Rule[] = [];
  if (opts.gitignore) {
    for (const base of Object.keys(ignores).sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b))) rules.push(...parseGitignore(ignores[base], base));
  }
  const extra = parseGitignore(opts.extra || '');
  const include: string[] = [];
  const skipped: Plan['skipped'] = [];
  for (const e of [...entries].sort((a, b) => a.path.localeCompare(b.path))) {
    const parts = e.path.split('/');
    const name = parts[parts.length - 1];
    if (parts.slice(0, -1).some((p) => ALWAYS_SKIP_DIRS.has(p)) || name === '.DS_Store') skipped.push({ path: e.path, reason: 'always skipped' });
    else if (opts.gitignore && isIgnored(rules, e.path)) skipped.push({ path: e.path, reason: '.gitignore' });
    else if (extra.length && isIgnored(extra, e.path)) skipped.push({ path: e.path, reason: 'your ignore rules' });
    else if (opts.lockfiles && LOCKFILES.has(name)) skipped.push({ path: e.path, reason: 'lockfile' });
    else if (BINARY_EXT.has(extOf(e.path))) skipped.push({ path: e.path, reason: 'binary' });
    else if (opts.maxBytes && e.size > opts.maxBytes) skipped.push({ path: e.path, reason: 'too large' });
    else include.push(e.path);
  }
  return { include, skipped };
}

/** A text tree of paths, like the `tree` command. */
export function renderTree(paths: string[], rootName: string): string {
  type Node = Map<string, Node>;
  const root: Node = new Map();
  for (const p of paths) { let n = root; for (const part of p.split('/')) { if (!n.has(part)) n.set(part, new Map()); n = n.get(part)!; } }
  const lines = [rootName + '/'];
  const walk = (n: Node, prefix: string) => {
    const kids = [...n.entries()].sort(([a, an], [b, bn]) => (bn.size ? 1 : 0) - (an.size ? 1 : 0) || a.localeCompare(b));
    kids.forEach(([name, child], i) => {
      const last = i === kids.length - 1;
      lines.push(`${prefix}${last ? '└── ' : '├── '}${name}${child.size ? '/' : ''}`);
      if (child.size) walk(child, prefix + (last ? '    ' : '│   '));
    });
  };
  walk(root, '');
  return lines.join('\n');
}

const LANG: Record<string, string> = { ts: 'ts', tsx: 'tsx', js: 'js', jsx: 'jsx', mjs: 'js', cjs: 'js', py: 'python', rb: 'ruby', go: 'go', rs: 'rust', java: 'java', kt: 'kotlin', swift: 'swift', c: 'c', h: 'c', cpp: 'cpp', cs: 'csharp', php: 'php', sh: 'bash', zsh: 'bash', md: 'markdown', json: 'json', yml: 'yaml', yaml: 'yaml', toml: 'toml', html: 'html', css: 'css', scss: 'scss', sql: 'sql', xml: 'xml', vue: 'vue', svelte: 'svelte', astro: 'astro' };
export const langOf = (p: string) => LANG[extOf(p)] || '';

/** A code fence longer than any run of backticks inside the text. */
export function fenceFor(text: string): string {
  let max = 2;
  for (const m of text.matchAll(/`+/g)) max = Math.max(max, m[0].length);
  return '`'.repeat(max + 1);
}

export interface PackFile { path: string; text: string; tokens: number }
export type Format = 'markdown' | 'xml';

const xmlAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function pack(name: string, files: PackFile[], format: Format, opts: { tree: boolean; tokenLabel: string }): string {
  const tree = opts.tree ? renderTree(files.map((f) => f.path), name) : '';
  if (format === 'xml') {
    const parts = [`<project name="${xmlAttr(name)}">`];
    if (tree) parts.push('<file_tree>', tree, '</file_tree>');
    parts.push('<files>');
    for (const f of files) parts.push(`<file path="${xmlAttr(f.path)}" ${opts.tokenLabel}="${f.tokens}">`, f.text.replace(/\n$/, ''), '</file>');
    parts.push('</files>', '</project>');
    return parts.join('\n') + '\n';
  }
  const parts = [`# ${name}`, ''];
  if (tree) parts.push('## File tree', '', '```text', tree, '```', '');
  parts.push('## Files', '');
  for (const f of files) {
    const fence = fenceFor(f.text);
    parts.push(`### ${f.path} (${f.tokens.toLocaleString('en-US')} ${opts.tokenLabel})`, '', fence + langOf(f.path), f.text.replace(/\n$/, ''), fence, '');
  }
  return parts.join('\n');
}

/** True when the first 8 KB holds a NUL byte. */
export function looksBinary(buf: Uint8Array): boolean {
  const n = Math.min(buf.length, 8192);
  for (let i = 0; i < n; i++) if (buf[i] === 0) return true;
  return false;
}
