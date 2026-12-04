import { readFileSync } from 'node:fs';
const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(process.argv[2])), verbosity: 0 }).promise;
const tc = await (await doc.getPage(Number(process.argv[3] || 1))).getTextContent();
console.log(tc.items.map((i) => JSON.stringify([i.str, i.transform.map((n) => Math.round(n))])).join('\n'));
