import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { unzipSync, strFromU8 } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { openTool, drop, fixture, downloadResult, readDownload, watchErrors, toolError, expectNoA11yViolations, expectNoHorizontalScroll, watchExternal } from './helpers';

const ev = (name: string) => fixture(`everyday/${name}`);

async function clickDownload(page: Page, name: string | RegExp) {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).first().click()]);
  return dl;
}

async function pdfText(buf: Buffer): Promise<string> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), verbosity: 0 }).promise;
  let text = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const tc = await (await doc.getPage(i)).getTextContent();
    text += tc.items.map((it) => ('str' in it ? it.str : '')).join(' ') + '\n';
  }
  return text;
}

async function decodeQr(png: Buffer): Promise<string[]> {
  const { readBarcodes, prepareZXingModule } = await import('zxing-wasm/reader');
  prepareZXingModule({ overrides: { wasmBinary: readFileSync('node_modules/zxing-wasm/dist/reader/zxing_reader.wasm').buffer as ArrayBuffer } });
  const r = await readBarcodes(new Uint8Array(png), { formats: ['QRCode'] });
  return r.map((x) => x.text);
}

test.describe('everyday files', () => {
  test('zip files: zips with the chosen level and reads back byte for byte @mobile', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'zip-files');
    await expect(page.getByRole('button', { name: 'Create zip' })).toBeDisabled();
    await drop(page, [ev('alpha.txt'), ev('beta.csv'), ev('tiny.png')]);
    await expect(page.getByText('3 files', { exact: false })).toBeVisible();
    await page.getByLabel('Zip file name').fill('my: files/2026');
    await page.getByLabel('Compression level').fill('9');
    await page.getByRole('button', { name: 'Create zip' }).click();
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toBe('my- files-2026.zip');
    const out = unzipSync(new Uint8Array(await readDownload(dl)));
    expect(Object.keys(out).sort()).toEqual(['alpha.txt', 'beta.csv', 'tiny.png']);
    expect(Buffer.from(out['alpha.txt']).equals(readFileSync(ev('alpha.txt')))).toBe(true);
    expect(Buffer.from(out['beta.csv']).equals(readFileSync(ev('beta.csv')))).toBe(true);
    expect(Buffer.from(out['tiny.png']).equals(readFileSync(ev('tiny.png')))).toBe(true);
    await expect(page.locator('[data-tool-statement]')).toContainText('Zip statement');
    await expect(page.locator('[data-tool-statement]')).toContainText('9 (smallest)');
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('zip files: duplicate names are kept apart and removing files works', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'zip-files');
    await drop(page, [ev('alpha.txt'), ev('beta.csv')]);
    await drop(page, [ev('alpha.txt')]);
    await page.getByRole('button', { name: 'Remove beta.csv' }).click();
    await page.getByRole('button', { name: 'Create zip' }).click();
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toBe('archive.zip');
    expect(Object.keys(unzipSync(new Uint8Array(await readDownload(dl)))).sort()).toEqual(['alpha (2).txt', 'alpha.txt']);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('unzip files: lists nested folders, extracts one and all', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'unzip-files');
    await drop(page, ev('sample.zip'));
    await expect(page.locator('[data-count]')).toHaveText('3');
    await expect(page.locator('tr[data-entry="docs/nested/deep.txt"]')).toContainText('25 bytes');
    await expect(page.locator('[data-tool-root]')).not.toContainText('null');
    await page.getByRole('button', { name: 'Extract docs/nested/deep.txt' }).click();
    const one = await downloadResult(page);
    expect(one.suggestedFilename()).toBe('deep.txt');
    expect((await readDownload(one)).toString()).toBe('Deep inside two folders.\n');
    await page.getByRole('button', { name: 'Extract all (3)' }).click();
    const result = page.locator('[data-tool-result]');
    await expect(result).toContainText('Extracted 3 files');
    const all = await downloadResult(page, /^Download all/);
    const files = unzipSync(new Uint8Array(await readDownload(all)));
    expect(Object.fromEntries(Object.entries(files).map(([k, v]) => [k.split('/').pop(), strFromU8(v)]))).toEqual({
      'hello.txt': 'Hello fnrow\n', 'readme.md': '# Read me\n\nNested file one.\n', 'deep.txt': 'Deep inside two folders.\n',
    });
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('unzip files: corrupt, locked and wrong files get plain messages', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'unzip-files');
    await drop(page, ev('corrupt.zip'));
    await expect(toolError(page)).toContainText('is not a readable zip file');
    await drop(page, ev('locked.zip'));
    await expect(toolError(page)).toContainText('password protected');
    await expect(page.locator('tr[data-entry="hello.txt"]')).toContainText('Locked');
    await drop(page, ev('sample.7z'));
    await expect(toolError(page)).toContainText('Open RAR and 7z files');
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('open RAR and 7z: engine gate, 7z, RAR and tar.gz contents read back', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'open-rar-7z');
    await expect(page.locator('[data-engine="libarchive"]')).toContainText('1.1 MB');
    await drop(page, ev('sample.7z'));
    await expect(page.getByText('sample.7z is ready to open')).toBeVisible();
    await page.getByRole('button', { name: /Download libarchive/ }).click();
    await expect(page.locator('[data-count]')).toHaveText('3', { timeout: 30_000 });
    await page.getByRole('button', { name: 'Extract docs/nested/deep.txt' }).click();
    const one = await downloadResult(page);
    expect(one.suggestedFilename()).toBe('deep.txt');
    expect((await readDownload(one)).toString()).toBe('Deep inside two folders.\n');

    await drop(page, ev('sample.rar'));
    await expect(page.locator('[data-count]')).toHaveText('2', { timeout: 30_000 });
    await page.getByRole('button', { name: 'Extract hello.txt' }).click();
    const rar = await downloadResult(page);
    expect((await readDownload(rar)).toString()).toBe('Hello fnrow\n');

    await drop(page, ev('sample.tar.gz'));
    await expect(page.locator('[data-count]')).toHaveText('3', { timeout: 30_000 });
    await page.getByRole('button', { name: 'Extract all (3)' }).click();
    await expect(page.locator('[data-tool-result]')).toContainText('Extracted 3 files');
    const all = await downloadResult(page, /^Download all/);
    const files = unzipSync(new Uint8Array(await readDownload(all)));
    expect(Object.values(files).map((v) => strFromU8(v)).sort()).toEqual(['# Read me\n\nNested file one.\n', 'Deep inside two folders.\n', 'Hello fnrow\n']);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('open RAR and 7z: corrupt and wrong files get plain messages', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'open-rar-7z');
    await page.getByRole('button', { name: /Download libarchive/ }).click();
    await expect(page.locator('[data-engine="libarchive"]')).toBeHidden({ timeout: 30_000 });
    await drop(page, ev('corrupt.7z'));
    await expect(toolError(page)).toContainText('corrupt.7z is not a 7z archive');
    await drop(page, ev('tiny.png'));
    await expect(toolError(page)).toContainText('not an archive this tool opens');
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('file type detector: real types, lying extension, rename @mobile', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'file-type-detector');
    await drop(page, [ev('tiny.png'), ev('holiday.jpg'), ev('report.docx'), ev('tone.wav'), ev('tone.mp3'), ev('tiny.pdf'), ev('book.epub'), ev('sample.7z'), ev('random.bin')]);
    const row = (n: string) => page.locator(`tr[data-file="${n}"]`);
    await expect(row('tiny.png').locator('[data-kind]')).toHaveText('PNG image');
    await expect(row('holiday.jpg').locator('[data-kind]')).toHaveText('PNG image');
    await expect(row('holiday.jpg')).toContainText('Named .jpg, but it is really a PNG image (.png).');
    await expect(row('report.docx').locator('[data-kind]')).toHaveText('Word document');
    await expect(row('tone.wav').locator('[data-kind]')).toHaveText('WAV audio');
    await expect(row('tone.mp3').locator('[data-kind]')).toHaveText('MP3 audio');
    await expect(row('tiny.pdf').locator('[data-kind]')).toHaveText('PDF document');
    await expect(row('book.epub').locator('[data-kind]')).toHaveText('EPUB ebook');
    await expect(row('sample.7z').locator('[data-kind]')).toHaveText('7-Zip archive');
    await expect(row('random.bin').locator('[data-kind]')).toHaveText('Unknown');
    await expect(page.locator('[data-mismatches]')).toHaveText('1');
    await expect(page.locator('[data-tool-root]')).not.toContainText('null');
    await page.getByRole('button', { name: 'Download it with the right extension' }).click();
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toBe('holiday.png');
    expect((await readDownload(dl)).equals(readFileSync(ev('holiday.jpg')))).toBe(true);
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('invoice generator: example invoice becomes a PDF that reads back', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'invoice-generator');
    await page.evaluate(() => localStorage.removeItem('helpytools:everyday:invoice-generator'));
    await page.reload();
    await expect(page.locator('[data-tool-root]')).not.toHaveAttribute('aria-busy', 'true');
    await page.getByRole('button', { name: 'Fill with an example' }).click();
    await expect(page.locator('[data-invoice-total]')).toHaveText('£2,754.00');
    await page.getByRole('button', { name: 'Create PDF' }).click();
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toBe('invoice-INV-0042.pdf');
    const buf = await readDownload(dl);
    const doc = await PDFDocument.load(buf);
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getTitle()).toBe('Invoice INV-0042');
    const text = (await pdfText(buf)).replace(/\s+/g, ' ');
    for (const s of ['INVOICE', 'INV-0042', 'Studio North Design', 'Riverside Bakery Ltd', 'Brand identity design', '£2,550.00', '£255.00', 'VAT (20%)', '£459.00', '£2,754.00']) expect(text).toContain(s);
    await expect(page.locator('[data-tool-statement]')).toContainText('£2,754.00');
    // Details are remembered for the next invoice.
    await page.getByRole('button', { name: /Start the next invoice/ }).click();
    await page.reload();
    await expect(page.getByLabel('Your name or business')).toHaveValue('Studio North Design');
    await expect(page.getByLabel('Invoice number')).toHaveValue('INV-0043');
    await expect(page.getByLabel('Client name')).toHaveValue('');
    await page.getByRole('button', { name: 'Clear saved details' }).click();
    await expect(page.getByLabel('Your name or business')).toHaveValue('');
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('invoice generator: missing details, bad numbers and a bad logo get plain messages @mobile', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'invoice-generator');
    await page.evaluate(() => localStorage.removeItem('helpytools:everyday:invoice-generator'));
    await page.reload();
    await expect(page.locator('[data-tool-root]')).not.toHaveAttribute('aria-busy', 'true');
    await page.getByRole('button', { name: 'Create PDF' }).click();
    await expect(toolError(page)).toHaveText('Add your name or business name first.');
    await page.getByLabel('Your name or business').fill('Me');
    await page.getByLabel('Client name').fill('You');
    await page.getByLabel('Description, line 1').fill('Work');
    await page.getByLabel('Unit price').fill('12x');
    await expect(page.getByText('Line 1: the price should be a number, like 120 or 99.50.')).toBeVisible();
    await page.getByRole('button', { name: 'Create PDF' }).click();
    await expect(toolError(page)).toHaveText('Line 1: the price should be a number, like 120 or 99.50.');
    await page.getByLabel('Logo (PNG or JPG, optional)').setInputFiles(ev('corrupt.png'));
    await expect(toolError(page)).toContainText('is not a PNG or JPG image');
    await page.getByLabel('Unit price').fill('100');
    await page.getByLabel('Logo (PNG or JPG, optional)').setInputFiles(ev('tiny.jpg'));
    await expect(page.getByRole('img', { name: 'Your logo' })).toBeVisible();
    await page.getByRole('button', { name: 'Create PDF' }).click();
    const dl = await downloadResult(page);
    const doc = await PDFDocument.load(await readDownload(dl));
    expect(doc.getPageCount()).toBe(1);
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('wifi QR code: escaped payload, PNG decodes to the same text @mobile', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'wifi-qr-code');
    await page.getByLabel('Network name (SSID)').fill('Cafe; "North"');
    await page.getByLabel('Password', { exact: true }).fill('pa:ss,word\\1');
    await page.getByLabel('Hidden network (it does not broadcast its name)').check();
    const expected = 'WIFI:T:WPA;S:Cafe\\; \\"North\\";P:pa\\:ss\\,word\\\\1;H:true;;';
    await expect(page.locator('[data-wifi-payload]')).toHaveText(expected);
    const dl = await clickDownload(page, 'Download PNG');
    expect(dl.suggestedFilename()).toBe('wifi-Cafe-North.png');
    expect(await decodeQr(await readDownload(dl))).toEqual([expected]);
    await page.getByLabel('Security').selectOption('nopass');
    await expect(page.locator('[data-wifi-payload]')).toHaveText('WIFI:T:nopass;S:Cafe\\; \\"North\\";H:true;;');
    await expect(page.getByLabel('Password', { exact: true })).toBeHidden();
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('wifi QR code: short WPA password and missing name are flagged', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'wifi-qr-code');
    await page.getByLabel('Password', { exact: true }).fill('short');
    await expect(page.getByText('WPA passwords are 8 to 63 characters long. This one has 5.')).toBeVisible();
    await page.getByLabel('Network name (SSID)').fill('');
    await expect(page.getByText('Enter the network name (SSID)', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Download PNG' }).click();
    await expect(toolError(page)).toHaveText('Enter the network name first.');
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('vCard generator: .vcf text is exact and the QR decodes to it', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'vcard-generator');
    await page.getByRole('button', { name: 'Clear all' }).click();
    await page.getByLabel('First name').fill('Zoë');
    await page.getByLabel('Last name').fill('Okafor');
    await page.getByLabel('Organisation').fill('Okafor, Byrne; Partners');
    await page.getByLabel('Mobile phone').fill('+1 555 0100');
    await page.getByLabel('Email').fill('zoe@example.com');
    const expected = 'BEGIN:VCARD\r\nVERSION:3.0\r\nN:Okafor;Zoë;;;\r\nFN:Zoë Okafor\r\nORG:Okafor\\, Byrne\\; Partners\r\nTEL;TYPE=CELL,VOICE:+1 555 0100\r\nEMAIL;TYPE=INTERNET,PREF:zoe@example.com\r\nEND:VCARD\r\n';
    await expect(page.locator('[data-vcard]')).toHaveText(expected.replace(/\r\n/g, '\n'));
    const vcf = await clickDownload(page, 'Download .vcf');
    expect(vcf.suggestedFilename().normalize('NFC')).toBe('Zoë-Okafor.vcf'); // WebKit hands back NFD names on macOS
    expect((await readDownload(vcf)).toString('utf8')).toBe(expected);
    const qr = await clickDownload(page, 'Download QR PNG');
    expect(await decodeQr(await readDownload(qr))).toEqual([expected]);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('vCard generator: bad email, empty name and an oversized note', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'vcard-generator');
    await page.getByLabel('Email').fill('not-an-email');
    await expect(page.getByText('The email address does not look right', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Download .vcf' }).click();
    await expect(toolError(page)).toContainText('The email address does not look right');
    await page.getByLabel('Email').fill('ada@example.com');
    await page.getByLabel('Note').fill('x'.repeat(3000));
    await expect(page.getByText('Too much text for one QR code', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Clear all' }).click();
    await page.getByRole('button', { name: 'Download .vcf' }).click();
    await expect(toolError(page)).toHaveText('Add a name or an organisation.');
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  for (const slug of ['zip-files', 'unzip-files', 'open-rar-7z', 'file-type-detector', 'invoice-generator', 'wifi-qr-code', 'vcard-generator']) {
    test(`${slug} passes axe`, async ({ page }) => {
      const external = watchExternal(page);
      await openTool(page, slug);
      await expectNoA11yViolations(page);
      expect(external).toEqual([]);
    });
  }
});
