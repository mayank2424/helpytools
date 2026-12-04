// Generates small fixtures for the Developer batch e2e tests. Run: node scripts/fixtures/dev.mjs
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

const OUT = join(process.cwd(), 'tests', 'fixtures', 'dev');
mkdirSync(OUT, { recursive: true });
const w = (name, data) => writeFileSync(join(OUT, name), data);

w('sample.json', '{"name":"fnrow","tools":[1,2,3],"big":12345678901234567890}\n');
w('broken.json', '{\n  "name": "fnrow",\n  "tools": [1, 2, 3,]\n}\n');
// Random bytes with NUL in them, named like a text file.
const junk = randomBytes(2048); junk[10] = 0; w('corrupt.json', junk);
w('hello.txt', 'hello fnrow\n');
w('a.env', 'APP_NAME=fnrow\nDEBUG=true\nAPI_KEY=abc123\nPORT=3000\n# comment\n');
w('b.env', 'APP_NAME=fnrow\nDEBUG=false\nPORT=3000\nSENTRY_DSN=https://example.invalid/1\n');
// A real PNG, Base64 encoded, for the decode-to-file path.
w('png.b64.txt', readFileSync(join(process.cwd(), 'tests', 'fixtures', 'not-text.png')).toString('base64'));
w('not-base64.txt', 'this is not base64 at all!\n');
console.log('dev fixtures written to', OUT);
