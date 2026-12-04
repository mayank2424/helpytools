// Copies (or downloads once) engine assets into public/engines so every engine is served from HelpyTools's own origin.
// Each batch declares its assets in scripts/engines/<name>.mjs:
//   export default [{ from: 'node_modules/pkg/file.wasm', to: 'pkg/file.wasm' }, { url: 'https://...', to: 'models/x.onnx' }]
// Add `fresh: true` to a url entry to re-download it on every run (for data such as exchange rates).
// Downloads are cached in .engine-cache/ so they happen once per machine. Run: node scripts/copy-engines.mjs
import { readdirSync, mkdirSync, copyFileSync, existsSync, writeFileSync, statSync, cpSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const OUT = join(ROOT, 'public', 'engines');
const CACHE = join(ROOT, '.engine-cache');
const dir = join(ROOT, 'scripts', 'engines');
const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.mjs')) : [];
let copied = 0, downloaded = 0, bytes = 0;
for (const f of files) {
  const list = (await import(pathToFileURL(join(dir, f)).href)).default;
  for (const item of list) {
    const dest = join(OUT, item.to);
    mkdirSync(dirname(dest), { recursive: true });
    if (item.from) {
      const src = join(ROOT, item.from);
      if (!existsSync(src)) throw new Error(`${f}: missing ${item.from}`);
      if (statSync(src).isDirectory()) cpSync(src, dest, { recursive: true });
      else copyFileSync(src, dest);
      copied++;
    } else if (item.url) {
      const cached = join(CACHE, item.to);
      if (!existsSync(cached) || item.fresh) {
        mkdirSync(dirname(cached), { recursive: true });
        const res = await fetch(item.url);
        if (!res.ok) throw new Error(`${f}: ${item.url} -> ${res.status}`);
        writeFileSync(cached, Buffer.from(await res.arrayBuffer()));
        downloaded++;
      }
      copyFileSync(cached, dest);
    }
    bytes += statSync(dest).isDirectory() ? 0 : statSync(dest).size;
  }
}
console.log(`engines: ${copied} copied, ${downloaded} downloaded, ${(bytes / 1e6).toFixed(1)} MB in public/engines`);
