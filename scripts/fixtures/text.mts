// Builds the fixtures for the text and documents batch: node scripts/fixtures/text.mts
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import * as XLSX from 'xlsx';
import { buildDocx, SAMPLE_BLOCKS } from '../../src/tools/word-to-markdown/sample.ts';

const OUT = join(process.cwd(), 'tests', 'fixtures', 'text');
mkdirSync(OUT, { recursive: true });
const w = (name: string, data: string | Uint8Array) => writeFileSync(join(OUT, name), data);

// Deterministic "random" bytes so fixtures do not change between runs.
let seed = 42;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed & 0xff; };
const junk = (n: number) => Uint8Array.from({ length: n }, rnd);

w('report.docx', buildDocx(SAMPLE_BLOCKS));
w('corrupt.docx', junk(2048));
w('legacy.doc', junk(1024));

w('notes.md', `# Field notes

Some **bold** text, some *italic* text and a [link](https://example.com).

- First item
- Second item

| Name | Score |
| :--- | ----: |
| Ada  | 92    |
| Linus | 87   |

\`\`\`js
console.log('hi');
\`\`\`
`);
w('second.md', '# Second file\n\nJust one paragraph.\n');
w('page.html', `<!doctype html><html><head><title>T</title><style>p{color:red}</style></head><body>
<h1>Hello</h1><p>A <strong>bold</strong> and <em>italic</em> line.</p>
<table><tr><th>A</th><th align="right">B</th></tr><tr><td>1</td><td align="right">2</td></tr></table>
<script>console.log('x')</script></body></html>`);
w('essay.txt', 'The cat sat on the mat. The dog sat on the log.\n\nA second paragraph here. It has two sentences.\n');
w('binary.txt', Uint8Array.from([0x48, 0x69, 0, 0, 1, 2, 3, 0, 0x50]));

w('cities.csv', 'name;country;population\n"Paris";France;2102650\n"São Paulo";Brazil;11451245\n"Line\nbreak";"Quote ""q""";5\n');
w('people.tsv', 'name\tage\nAda\t36\nLinus\t28\n');

const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Product', 'Price', 'Stock'], ['Pen', 1.5, 120], ['Notebook', 4.25, 40], ['Lamp', 22, 7]]), 'Inventory');
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Month', 'Sales'], ['Jan', 100], ['Feb', 140]]), 'Sales');
w('book.xlsx', new Uint8Array(XLSX.write(wb, { bookType: 'xlsx', type: 'array' })));
w('corrupt.xlsx', junk(4096));
w('items.json', JSON.stringify([{ id: 1, name: 'Alpha', tags: ['a', 'b'] }, { id: 2, name: 'Beta', active: true }], null, 2));
w('broken.json', '{ "id": 1, "name": ');
console.log('text fixtures written to', OUT);
