// Fixtures for the Developer batch, group B (hash, checksum). Run: node scripts/fixtures/dev.b.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const OUT = join(process.cwd(), 'tests', 'fixtures', 'dev');
mkdirSync(OUT, { recursive: true });
const hello = Buffer.from('hello fnrow\n');
writeFileSync(join(OUT, 'b-hello.txt'), hello);
// A SHA256SUMS style list with two entries; the second names b-hello.txt.
const sha = createHash('sha256').update(hello).digest('hex');
writeFileSync(join(OUT, 'b-SHA256SUMS.txt'), `${'0'.repeat(64)}  other.iso\n${sha}  b-hello.txt\n`);
console.log('b fixtures written; sha256 of b-hello.txt =', sha);
