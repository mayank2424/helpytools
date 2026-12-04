/**
 * After astro build:
 * 1. Split files over the Workers 25 MiB asset limit into parts (the Worker joins them; see worker/index.ts).
 * 2. Write dist/_headers from worker/headers.ts.
 * 3. Render OG images.
 */
import { writeFile, readdir, stat, open, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join, relative } from 'node:path';
import { headersFile } from '../worker/headers.ts';

const ROOT = new URL('..', import.meta.url).pathname;
const DIST = join(ROOT, 'dist');
const LIMIT = 24 * 1024 * 1024;
const PART = 20 * 1024 * 1024;
const TYPES = { '.wasm': 'application/wasm', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.onnx': 'application/octet-stream', '.data': 'application/octet-stream' };

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p); else yield p;
  }
}

const parts = {};
for await (const file of walk(DIST)) {
  const { size } = await stat(file);
  if (size <= LIMIT) continue;
  const fh = await open(file, 'r');
  const n = Math.ceil(size / PART);
  for (let i = 0; i < n; i++) {
    const buf = Buffer.alloc(Math.min(PART, size - i * PART));
    await fh.read(buf, 0, buf.length, i * PART);
    await writeFile(`${file}.part${i}`, buf);
  }
  await fh.close();
  await rm(file);
  const url = `/${relative(DIST, file).split('\\').join('/')}`;
  const ext = url.slice(url.lastIndexOf('.'));
  parts[url] = { size, parts: n, type: TYPES[ext] || 'application/octet-stream' };
  console.log(`split ${url} (${(size / 1048576).toFixed(1)} MiB) into ${n} parts`);
}
await writeFile(join(DIST, '_parts.json'), JSON.stringify(parts, null, 2));
await writeFile(join(DIST, '_headers'), headersFile());
console.log('wrote dist/_headers and dist/_parts.json');
execFileSync(process.execPath, [join(ROOT, 'scripts/render-images.mjs'), 'og'], { stdio: 'inherit' });
