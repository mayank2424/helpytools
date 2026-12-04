// Fixtures for tests/e2e/security.spec.ts. Run: node scripts/fixtures/security.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import QRCode from 'qrcode';

const dir = 'tests/fixtures/security';
mkdirSync(dir, { recursive: true });
const p = (n) => `${dir}/${n}`;

// A .env with fake keys in real formats (the AWS pair is Amazon's documentation example).
writeFileSync(p('sample.env'), [
  'AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE',
  'AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  'GITHUB_TOKEN=ghp_' + 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8',
  'DATABASE_URL=postgres://app:S3cr3tPa55@db.internal:5432/app',
  'LOG_LEVEL=debug',
  '',
].join('\n'));

// Binary noise with a .env name (not a text file).
writeFileSync(p('binary.env'), Buffer.from(Array.from({ length: 512 }, (_, i) => (i * 37) % 256)));

// A minimal Word document with personal properties, a comment and a tracked change.
const ct = '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
const core = '<?xml version="1.0"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/"><dc:title>Salary review</dc:title><dc:creator>Asha Rao</dc:creator><cp:lastModifiedBy>Li Wei</cp:lastModifiedBy><dcterms:created>2026-03-02T09:15:00Z</dcterms:created></cp:coreProperties>';
const app = '<?xml version="1.0"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Company>Acme Widgets Ltd</Company><TotalTime>95</TotalTime><Application>Microsoft Office Word</Application></Properties>';
const doc = '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:ins w:id="1" w:author="Li Wei"><w:r><w:t>Hi</w:t></w:r></w:ins></w:p></w:body></w:document>';
const comments = '<?xml version="1.0"?><w:comments xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:comment w:id="0" w:author="Sam Patel"><w:p/></w:comment></w:comments>';
writeFileSync(p('report.docx'), zipSync({ '[Content_Types].xml': strToU8(ct), 'docProps/core.xml': strToU8(core), 'docProps/app.xml': strToU8(app), 'word/document.xml': strToU8(doc), 'word/comments.xml': strToU8(comments) }));

// A ZIP signature followed by noise: looks like Office, cannot be opened.
writeFileSync(p('corrupt.docx'), Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), Buffer.from(Array.from({ length: 300 }, (_, i) => (i * 91) % 256))]));

// A PDF with an author.
const pdf = await PDFDocument.create();
pdf.addPage([200, 200]);
pdf.setAuthor('Asha Rao'); pdf.setTitle('Board notes'); pdf.setProducer('fnrow fixture');
writeFileSync(p('notes.pdf'), await pdf.save());

// An FNEC header followed by noise: an encrypted file that is cut short.
writeFileSync(p('corrupt.fnenc'), Buffer.concat([Buffer.from('FNEC', 'latin1'), Buffer.from([1, 2, 1, 0, 9, 0x27, 0xc0, 0, 0, 0, 0, 0]), Buffer.alloc(20, 7)]));

// QR codes: a TOTP setup link (RFC 6238 SHA-1 seed) and a plain web address.
await QRCode.toFile(p('totp-qr.png'), 'otpauth://totp/ACME:jane@example.com?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=ACME', { width: 300, margin: 4 });
await QRCode.toFile(p('url-qr.png'), 'https://example.com/', { width: 300, margin: 4 });
console.log('security fixtures written');
