// Generates the small fixtures for tests/e2e/ai-agents.spec.ts. Run: node scripts/fixtures/ai-agents.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { randomBytes } from 'node:crypto';

const OUT = join(process.cwd(), 'tests', 'fixtures', 'ai-agents');
const put = (p, data) => { const f = join(OUT, p); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, data); };

// Random bytes with a NUL, saved under text extensions: every text tool must refuse these politely.
for (const name of ['corrupt.txt', 'corrupt.json', 'corrupt.jsonl', 'corrupt.csv', 'corrupt.yaml']) put(name, Buffer.concat([randomBytes(2000), Buffer.from([0, 0, 0])]));

// context-packer: a tiny project.
put('project/.gitignore', 'dist/\n*.log\n');
put('project/package.json', '{\n  "name": "demo",\n  "version": "1.0.0"\n}\n');
put('project/package-lock.json', '{ "lockfileVersion": 3 }\n');
put('project/src/index.ts', 'export const add = (a: number, b: number) => a + b;\n');
put('project/src/util/format.ts', 'export function shout(s: string) {\n  return s.toUpperCase();\n}\n');
put('project/README.md', '# Demo\n\nRun `npm test`.\n\n```sh\nnpm test\n```\n');
put('project/dist/index.js', 'exports.add = (a, b) => a + b;\n');
put('project/debug.log', 'noise\n');
put('project/logo.png', Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4b40000000049454e44ae426082', 'hex'));
