import { test, expect, type Page } from '@playwright/test';
import * as XLSX from 'xlsx';
import { openTool, drop, fixture, downloadResult, readDownload, watchErrors, toolError, expectNoA11yViolations, expectNoHorizontalScroll, watchExternal } from './helpers';

const T = (name: string) => fixture(`text/${name}`);
const SLUGS = ['word-counter', 'case-converter', 'sort-lines', 'remove-duplicate-lines', 'find-and-replace', 'text-diff', 'clean-ai-text', 'markdown-editor', 'markdown-to-html', 'markdown-to-pdf', 'html-to-markdown', 'markdown-table-generator', 'csv-editor', 'spreadsheet-converter', 'word-to-markdown', 'text-to-speech', 'lorem-ipsum', 'slug-generator', 'readability-checker'];

function watch(page: Page) {
  const errors = watchErrors(page);
  const external = watchExternal(page);
  return { errors, external, check: () => { expect(errors).toEqual([]); expect(external).toEqual([]); } };
}
const input = (page: Page) => page.locator('[data-tool-root] textarea').first();
const output = (page: Page, label = 'Result') => page.locator('[data-tool-root]').getByLabel(label, { exact: true });
const statValue = (page: Page, label: string) => page.locator('.stat', { has: page.locator('span', { hasText: new RegExp(`^${label}$`, 'i') }) }).locator('b');
async function downloadFrom(page: Page, name: string | RegExp) {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('[data-tool-root]').getByRole('button', { name, exact: typeof name === 'string' }).first().click()]);
  return dl;
}

test.describe('text and documents', () => {
  test('word counter counts as you type and reads .docx @mobile', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'word-counter');
    await input(page).fill("Hello world. Don't stop: it's well-known!\n\nSecond para here.");
    await expect(statValue(page, 'Words')).toHaveText('9');
    await expect(statValue(page, 'Sentences')).toHaveText('3');
    await expect(statValue(page, 'Paragraphs')).toHaveText('2');
    await expect(statValue(page, 'Characters')).toHaveText('59');
    await drop(page, T('report.docx'));
    await expect(input(page)).toHaveValue(/Quarterly update/);
    await expect(statValue(page, 'Words')).toHaveText('46');
    await expectNoHorizontalScroll(page);
    w.check();
  });

  test('word counter handles 1 MB quickly and rejects binary files', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'word-counter');
    const big = 'The quick brown fox jumps over the lazy dog. '.repeat(23_000);
    await input(page).fill(big);
    await expect(statValue(page, 'Words')).toHaveText('207,000', { timeout: 5000 });
    await drop(page, T('binary.txt'));
    await expect(toolError(page)).toContainText('does not look like a text file');
    await drop(page, fixture('not-text.png'));
    await expect(toolError(page)).toContainText('not a file this tool can open');
    w.check();
  });

  test('case converter', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'case-converter');
    await input(page).fill('the lord of the rings: the return of the king\nuser account id');
    await expect(output(page, 'Converted text')).toHaveValue('The Lord of the Rings: The Return of the King\nUser Account Id');
    await page.getByRole('button', { name: 'snake_case' }).click();
    await expect(output(page, 'Converted text')).toHaveValue('the_lord_of_the_rings_the_return_of_the_king\nuser_account_id');
    await page.getByRole('button', { name: 'camelCase' }).click();
    await expect(output(page, 'Converted text')).toHaveValue('theLordOfTheRingsTheReturnOfTheKing\nuserAccountId');
    const dl = await downloadFrom(page, 'Download');
    expect((await readDownload(dl)).toString()).toBe('theLordOfTheRingsTheReturnOfTheKing\nuserAccountId');
    await drop(page, fixture('not-text.png'));
    await expect(toolError(page)).toContainText('not-text.png is not a file this tool can open');
    w.check();
  });

  test('sort lines', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'sort-lines');
    await input(page).fill('file 10\nFile 2\nbanana\n\napple\nfile 1\n');
    await expect(output(page, 'Sorted lines')).toHaveValue('apple\nbanana\nfile 1\nFile 2\nfile 10');
    await page.getByRole('button', { name: 'A to Z' }).click();
    await expect(output(page, 'Sorted lines')).toHaveValue('apple\nbanana\nfile 1\nfile 10\nFile 2');
    await page.getByRole('button', { name: 'Length' }).click();
    await expect(output(page, 'Sorted lines')).toHaveValue('apple\nfile 1\nFile 2\nbanana\nfile 10');
    await page.getByRole('button', { name: 'Shuffle', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Shuffle again' })).toBeVisible();
    expect((await output(page, 'Sorted lines').inputValue()).split('\n').sort()).toEqual(['File 2', 'apple', 'banana', 'file 1', 'file 10']);
    w.check();
  });

  test('remove duplicate lines', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'remove-duplicate-lines');
    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(output(page, 'Unique lines')).toHaveValue('apples\nBananas\n  bananas\ncherries\ndates\nelderberries');
    await expect(page.locator('.tx__status')).toHaveText('Removed 3 duplicate lines and 1 empty. 6 lines left.');
    await page.getByText('Ignore case').click();
    await expect(output(page, 'Unique lines')).toHaveValue('apples\nBananas\ncherries\ndates\nelderberries');
    w.check();
  });

  test('find and replace with regex groups', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'find-and-replace');
    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(page.locator('.tx__status')).toHaveText('3 matches, 3 replaced.');
    await expect(output(page)).toHaveValue(/Order 15\/03\/2024: 3 apples/);
    await expect(page.locator('.fr__preview mark')).toHaveCount(3);
    await page.getByLabel('Find', { exact: true }).fill('(');
    await expect(page.locator('.tx__status')).toContainText('That regular expression is not valid');
    await page.getByText('Regular expression').click();
    await page.getByLabel('Find', { exact: true }).fill('apple');
    await page.getByLabel('Replace with').fill('pear');
    await page.getByText('Whole words').click();
    await expect(page.locator('.tx__status')).toHaveText('1 match, 1 replaced.');
    w.check();
  });

  test('text diff by line and word, patch download, bad file @mobile', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'text-diff');
    await page.getByLabel('Original', { exact: true }).fill('alpha\nbeta\ngamma\n');
    await page.getByLabel('Changed', { exact: true }).fill('alpha\nBETA two\ngamma\ndelta\n');
    await expect(page.locator('.df__summary')).toContainText('+2 lines added');
    await expect(page.locator('.df__summary')).toContainText('-1 removed');
    await expect(page.locator('.df__view ins').first()).toHaveText('BETA two');
    const dl = await downloadFrom(page, 'Download .diff');
    const patch = (await readDownload(dl)).toString();
    expect(patch).toContain('-beta\n+BETA two\n');
    expect(patch).toContain('+delta');
    await page.getByRole('button', { name: 'Word', exact: true }).click();
    await expect(page.locator('.df__summary')).toContainText('words added');
    await page.getByText('Ignore case').click();
    await page.getByRole('button', { name: 'Line', exact: true }).click();
    await expect(page.locator('.df__summary')).toContainText('+2 lines added');
    await drop(page, fixture('not-text.png'));
    await expect(toolError(page)).toContainText('is not a text file');
    await page.locator('[data-tool-root] input[type=file]').nth(1).setInputFiles(T('essay.txt'));
    await expect(page.getByLabel('Changed', { exact: true })).toHaveValue(/The cat sat on the mat/);
    await expectNoHorizontalScroll(page);
    w.check();
  });

  test('clean AI text shows and removes hidden characters @mobile', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'clean-ai-text');
    await input(page).fill('\u23FA Hello\u200B world\u200B, this is a \u201Ctest\u201D.\u00A0Done.   \n\n\n\n  Next line.');
    await expect(page.getByText('Zero width space: 2')).toBeVisible();
    await expect(page.getByText('Non-breaking space: 1')).toBeVisible();
    await expect(page.locator('.ca__hid')).toHaveCount(2);
    await expect(output(page, 'Clean text')).toHaveValue('Hello world, this is a \u201Ctest\u201D. Done.\n\nNext line.');
    await page.getByLabel('Quotes').selectOption('straight');
    await expect(output(page, 'Clean text')).toHaveValue('Hello world, this is a "test". Done.\n\nNext line.');
    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(output(page, 'Clean text')).toHaveValue(/^Here is a summary of the changes I made to the project\. The build now passes on every platform and the tests cover the new parser\.\n\nKey points:\n- The/);
    await expectNoHorizontalScroll(page);
    w.check();
  });

  test('markdown editor previews safely and downloads @mobile', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'markdown-editor');
    await page.evaluate(() => localStorage.removeItem('helpytools:markdown-editor:draft'));
    const ed = page.getByLabel('Markdown', { exact: true });
    await ed.fill('# Hello *there*\n\n![remote](https://example.com/x.png)\n\n<img src=x onerror="window.__xss=1">\n\n- [x] done');
    const pv = page.getByRole('region', { name: 'Preview' });
    await expect(pv.locator('h1')).toHaveText('Hello there');
    await expect(pv.locator('img').first()).not.toHaveAttribute('src', /example\.com/);
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
    await expect(page.locator('.me__count')).toContainText('6 words');
    await ed.fill('plain');
    await ed.selectText();
    await page.getByRole('button', { name: 'Bold' }).click();
    await expect(ed).toHaveValue('**plain**');
    const md = await downloadFrom(page, 'Download .md');
    expect(md.suggestedFilename()).toBe('document.md');
    expect((await readDownload(md)).toString()).toBe('**plain**');
    const html = await downloadFrom(page, 'Download .html');
    const body = (await readDownload(html)).toString();
    expect(body).toContain('<!doctype html>');
    expect(body).toContain('<p><strong>plain</strong></p>');
    await page.reload();
    await expect(page.getByLabel('Markdown', { exact: true })).toHaveValue('**plain**');
    await drop(page, fixture('not-text.png'));
    await expect(toolError(page)).toContainText('is not a Markdown or text file');
    await expectNoHorizontalScroll(page);
    w.check();
  });

  test('markdown to html: files and standalone page', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'markdown-to-html');
    await input(page).fill('# Title\n\nSome **bold**.');
    await expect(output(page, 'HTML')).toHaveValue('<h1 id="title">Title</h1>\n<p>Some <strong>bold</strong>.</p>\n');
    await page.getByText('Full standalone page').click();
    await drop(page, [T('notes.md'), T('second.md')]);
    await expect(page.locator('[data-tool-result]')).toContainText('Converted 2 Markdown files to HTML.');
    const [one] = await Promise.all([page.waitForEvent('download'), page.locator('[data-tool-result]').getByRole('button', { name: 'Download notes.html' }).click()]);
    const html = (await readDownload(one)).toString();
    expect(html).toContain('<title>Field notes</title>');
    expect(html).toContain('<h1 id="field-notes">Field notes</h1>');
    expect(html).toContain('<th align="right">Score</th>');
    expect(html).toContain('<a href="https://example.com" target="_blank" rel="noopener noreferrer">link</a>');
    await expect(page.locator('[data-tool-statement]')).toContainText('MARKDOWN TO HTML');
    await drop(page, fixture('not-text.png'));
    await expect(toolError(page)).toContainText('not a file this tool can open');
    w.check();
  });

  test('markdown to pdf makes a real PDF', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'markdown-to-pdf');
    await page.getByRole('button', { name: 'Make PDF' }).click();
    await expect(toolError(page)).toContainText('There is no Markdown to convert yet');
    await page.getByRole('button', { name: 'Try an example' }).click();
    await page.getByRole('button', { name: 'Letter' }).click();
    await page.getByRole('button', { name: 'Make PDF' }).click();
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toBe('weekend-trip.pdf');
    const bytes = await readDownload(dl);
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), useSystemFonts: false }).promise;
    expect(doc.numPages).toBeGreaterThanOrEqual(1);
    let text = '';
    const annots: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const pg = await doc.getPage(i);
      if (i === 1) expect(Math.round(pg.view[2])).toBe(612);
      text += (await pg.getTextContent()).items.map((it) => ('str' in it ? it.str : '')).join(' ');
      annots.push(...(await pg.getAnnotations()).map((a: { url?: string }) => a.url || ''));
    }
    for (const s of ['Weekend trip plan', 'Packing list', 'Rain jacket', 'Summit trail', 'Start: 07:00', 'Привет, мир', 'Καλημέρα', 'Tiếng Việt', '1 / ']) expect(text).toContain(s);
    expect(annots).toContain('https://example.com/map');
    const meta = await doc.getMetadata();
    expect((meta.info as { Title?: string }).Title).toBe('Weekend trip plan');
    await expect(page.locator('[data-tool-statement]')).toContainText('Letter');
    w.check();
  });

  test('html to markdown with GFM tables', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'html-to-markdown');
    await input(page).fill('<h2>Hi</h2><p>A <a href="https://x.y">link</a></p><ul><li>one</li></ul>');
    await expect(output(page, 'Markdown')).toHaveValue('## Hi\n\nA [link](https://x.y)\n\n-   one\n');
    await drop(page, T('page.html'));
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toBe('page.md');
    expect((await readDownload(dl)).toString()).toBe('# Hello\n\nA **bold** and *italic* line.\n\n| A   |   B |\n| --- | --: |\n| 1   |   2 |\n');
    await drop(page, fixture('not-text.png'));
    await expect(toolError(page)).toContainText('not a file this tool can open');
    w.check();
  });

  test('markdown table generator from spreadsheet cells', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'markdown-table-generator');
    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(page.getByLabel('Markdown', { exact: true })).toHaveValue([
      '| Plan | Price | Storage |     Users     |',
      '| ---- | ----: | ------: | :-----------: |',
      '| Free |    $0 |    5 GB |       1       |',
      '| Pro  |    $8 |  100 GB |       5       |',
      '| Team |   $20 |    1 TB |   Unlimited   |',
    ].join('\n'));
    await page.getByLabel('Row 1, column A').fill('Basic | free');
    await expect(page.getByLabel('Markdown', { exact: true })).toHaveValue(/\| Basic \\\| free \|/);
    await page.getByRole('button', { name: 'Delete column D' }).click();
    await page.getByRole('button', { name: 'Add row' }).click();
    await expect(page.locator('.tx__status')).toHaveText('4 rows, 3 columns.');
    await page.getByText('Paste or open data').click();
    await page.getByLabel('Cells from a spreadsheet, CSV or Markdown table').fill('');
    await page.getByRole('button', { name: 'Use pasted data' }).click();
    await expect(toolError(page)).toContainText('There is no table in that text');
    w.check();
  });

  test('csv editor opens, edits, sorts and saves @mobile', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'csv-editor');
    await drop(page, T('cities.csv'));
    await expect(page.locator('.ce__info')).toHaveText('cities.csv: 3 rows, 3 columns.');
    await expect(page.getByLabel('Save with separator')).toHaveValue(';');
    await page.getByLabel('name, row 2').fill('São Paulo City');
    await page.getByRole('button', { name: 'Sort by population' }).click();
    await page.getByRole('button', { name: 'Sort by population' }).click();
    await page.getByLabel('Save with separator').selectOption(',');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save as CSV' }).click()]);
    expect(dl.suggestedFilename()).toBe('cities-edited.csv');
    expect((await readDownload(dl)).toString()).toBe('name,country,population\r\nSão Paulo City,Brazil,11451245\r\nParis,France,2102650\r\n"Line\nbreak","Quote ""q""",5\r\n');
    await expect(page.locator('[data-tool-statement]')).toContainText('CSV SAVED');
    await expectNoHorizontalScroll(page);
    w.check();
  });

  test('csv editor stays fast with 50,000 rows', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'csv-editor');
    const rows = ['id,name,score', ...Array.from({ length: 50_000 }, (_, i) => `${i + 1},Person ${i + 1},${(i * 7919) % 1000}`)].join('\n');
    await page.locator('[data-tool-root] input[type=file]').first().setInputFiles({ name: 'big.csv', mimeType: 'text/csv', buffer: Buffer.from(rows) });
    await expect(page.locator('.ce__info')).toHaveText('big.csv: 50,000 rows, 3 columns.', { timeout: 20_000 });
    expect(await page.locator('.ce__row').count()).toBeLessThan(60);
    await page.locator('.ce__scroll').evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await expect(page.getByLabel('name, row 50000')).toHaveValue('Person 50000');
    await page.getByLabel('Filter rows').fill('Person 4999');
    await expect(page.locator('.ce__info')).toHaveText('big.csv: 11 of 50,000 rows, 3 columns.');
    await page.getByRole('button', { name: 'Delete row 4999', exact: true }).click();
    await expect(page.locator('.ce__info')).toHaveText('big.csv: 10 of 49,999 rows, 3 columns.');
    w.check();
  });

  test('csv editor rejects binary and non-CSV files', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'csv-editor');
    await page.locator('[data-tool-root] input[type=file]').first().setInputFiles({ name: 'bad.csv', mimeType: 'text/csv', buffer: Buffer.from([0, 1, 2, 0, 3]) });
    await expect(toolError(page)).toContainText('does not look like a CSV file');
    await drop(page, fixture('not-text.png'));
    await expect(toolError(page)).toContainText('not-text.png is not a CSV file');
    w.check();
  });

  test('spreadsheet converter: CSV to xlsx and back @mobile', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'spreadsheet-converter');
    await drop(page, T('cities.csv'));
    await expect(page.locator('[data-tool-root] .tx__status')).toHaveText('1 sheet in cities.csv.');
    await page.getByRole('button', { name: /^Convert/ }).click();
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toBe('cities.xlsx');
    const wb = XLSX.read(await readDownload(dl), { type: 'buffer' });
    expect(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 })).toEqual([['name', 'country', 'population'], ['Paris', 'France', '2102650'], ['São Paulo', 'Brazil', '11451245'], ['Line\nbreak', 'Quote "q"', '5']]);
    await expectNoHorizontalScroll(page);
    w.check();
  });

  test('spreadsheet converter: pick a sheet of an xlsx, JSON out, bad files', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'spreadsheet-converter');
    await drop(page, T('book.xlsx'));
    await expect(page.getByLabel('Sheet', { exact: true })).toContainText('Sales (3 rows)');
    await page.getByLabel('Sheet', { exact: true }).selectOption('Sales');
    await page.getByRole('button', { name: 'CSV', exact: true }).click();
    await page.getByRole('button', { name: /^Convert/ }).click();
    let dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toBe('book.csv');
    expect((await readDownload(dl)).toString()).toBe('Month,Sales\nJan,100\nFeb,140');
    await page.getByLabel('Sheet', { exact: true }).selectOption('Inventory');
    await page.getByRole('button', { name: 'JSON', exact: true }).click();
    await page.getByRole('button', { name: /^Convert/ }).click();
    dl = await downloadResult(page);
    expect(JSON.parse((await readDownload(dl)).toString())).toEqual([{ Product: 'Pen', Price: 1.5, Stock: 120 }, { Product: 'Notebook', Price: 4.25, Stock: 40 }, { Product: 'Lamp', Price: 22, Stock: 7 }]);
    await page.getByRole('button', { name: 'Remove book.xlsx' }).click();
    await drop(page, T('items.json'));
    await page.getByRole('button', { name: 'Excel (.xlsx)' }).click();
    await page.getByRole('button', { name: /^Convert/ }).click();
    dl = await downloadResult(page);
    const wb = XLSX.read(await readDownload(dl), { type: 'buffer' });
    expect(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]])).toEqual([{ id: 1, name: 'Alpha', tags: '["a","b"]' }, { id: 2, name: 'Beta', active: true }]);
    await drop(page, T('corrupt.xlsx'));
    await expect(toolError(page)).toContainText('corrupt.xlsx is not a valid Excel file');
    await drop(page, T('broken.json'));
    await expect(toolError(page)).toContainText('This is not valid JSON');
    await drop(page, fixture('not-text.png'));
    await expect(toolError(page)).toContainText('is not a spreadsheet this tool reads');
    w.check();
  });

  test('word to markdown converts a .docx', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'word-to-markdown');
    await drop(page, T('report.docx'));
    await page.getByRole('button', { name: 'Convert to Markdown' }).click();
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toBe('report.md');
    const md = (await readDownload(dl)).toString();
    expect(md.replace(/base64,[A-Za-z0-9+/=]+/, 'base64,X')).toBe([
      '# Quarterly update',
      '',
      'Sales grew **12 percent** this quarter, led by the *new subscription plan*.',
      '',
      '## Highlights',
      '',
      '-   Two new markets opened',
      '-   Support response under one hour',
      '',
      '## Next steps',
      '',
      '1.  Hire two engineers',
      '2.  Launch the mobile app',
      '',
      '| Region | Revenue |',
      '| ------ | ------- |',
      '| Europe | 1.2 M   |',
      '| Asia   | 0.9 M   |',
      '',
      'Read the [full report](https://example.com/report) online.',
      '',
      '![Amber square](data:image/png;base64,X)',
      '',
    ].join('\n'));
    await page.getByRole('button', { name: 'Plain text' }).click();
    await page.getByRole('button', { name: 'Convert to plain text' }).click();
    const txt = (await readDownload(await downloadResult(page))).toString();
    expect(txt.startsWith('Quarterly update\n\nSales grew 12 percent this quarter')).toBe(true);
    await expect(page.locator('[data-tool-statement]')).toContainText('WORD CONVERSION');
    w.check();
  });

  test('word to markdown explains bad files', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'word-to-markdown');
    await drop(page, T('legacy.doc'));
    await expect(toolError(page)).toContainText('Older .doc files need to be saved as .docx first');
    await drop(page, T('corrupt.docx'));
    await page.getByRole('button', { name: 'Convert to Markdown' }).click();
    await expect(toolError(page)).toContainText('corrupt.docx could not be read as a Word document');
    w.check();
  });

  test('text to speech speaks with highlighting and offers no download', async ({ page }) => {
    await page.addInitScript(() => {
      const spoken: string[] = [];
      class FakeUtterance { text: string; voice: unknown = null; lang = ''; rate = 1; pitch = 1; onstart?: () => void; onend?: () => void; onboundary?: (e: unknown) => void; onerror?: (e: unknown) => void; constructor(t: string) { this.text = t; } }
      const synth = {
        speaking: false, paused: false,
        getVoices: () => [{ name: 'Test Voice', lang: 'en-US', default: true, localService: true, voiceURI: 't' }],
        speak(u: FakeUtterance) {
          spoken.push(u.text);
          setTimeout(() => { u.onstart?.(); u.onboundary?.({ name: 'word', charIndex: 6, charLength: 5 }); }, 20);
          (window as unknown as { __finish: () => void }).__finish = () => u.onend?.();
        },
        cancel() {}, pause() {}, resume() {},
        addEventListener() {}, removeEventListener() {},
      };
      Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
      (window as unknown as Record<string, unknown>).SpeechSynthesisUtterance = FakeUtterance;
      (window as unknown as { __spoken: string[] }).__spoken = spoken;
    });
    const w = watch(page);
    await openTool(page, 'text-to-speech');
    await expect(page.getByLabel('Voice')).toContainText('Test Voice (en-US)');
    await input(page).fill('Hello world, this is fnrow.');
    await page.getByRole('button', { name: 'Speak' }).click();
    await expect(page.locator('.ts__read mark')).toHaveText('world');
    expect(await page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken)).toEqual(['Hello world, this is fnrow.']);
    await page.getByRole('button', { name: 'Pause' }).click();
    await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible();
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect(page.getByRole('button', { name: 'Speak' })).toBeEnabled();
    await expect(page.locator('[data-tool-root]').getByRole('button', { name: /download/i })).toHaveCount(0);
    w.check();
  });

  test('text to speech explains when the browser has no speech synthesis', async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); });
    await openTool(page, 'text-to-speech');
    await expect(toolError(page)).toContainText('does not support speech synthesis');
  });

  test('lorem ipsum', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'lorem-ipsum');
    const out = page.getByLabel('Placeholder text');
    await expect(out).toHaveValue(/^Lorem ipsum dolor sit amet, consectetur adipiscing elit\. /);
    expect((await out.inputValue()).split('\n\n')).toHaveLength(3);
    await page.getByRole('button', { name: 'Words' }).click();
    await page.getByLabel('How many').fill('5');
    await expect(out).toHaveValue('Lorem ipsum dolor sit amet.');
    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(out).toHaveValue(/^<ul>\n  <li>/);
    expect((await out.inputValue()).match(/<li>/g)).toHaveLength(5);
    w.check();
  });

  test('slug generator', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'slug-generator');
    await input(page).fill('10 Tips for Better Sleep & More Energy\nCafé Crème\n\nКак приготовить борщ');
    await expect(output(page, 'Slugs')).toHaveValue('10-tips-for-better-sleep-and-more-energy\ncafe-creme\n\nkak-prigotovit-borshch');
    await page.getByLabel('Separator').selectOption('_');
    await page.getByLabel('Maximum length (0 for none)').fill('12');
    await expect(output(page, 'Slugs')).toHaveValue('10_tips_for\ncafe_creme\n\nkak');
    w.check();
  });

  test('readability checker scores and highlights', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'readability-checker');
    await input(page).fill('The cat sat on the mat. The dog ran.');
    await expect(page.locator('.big-num')).toHaveText('117.7');
    await expect(page.locator('.rc__band')).toHaveText('Very easy: 5th grade reading level');
    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(page.locator('.rc__vlong')).toHaveCount(1);
    await expect(page.locator('.rc__pass').first()).toHaveText('was made');
    await drop(page, T('report.docx'));
    await expect(input(page)).toHaveValue(/Quarterly update/);
    w.check();
  });

  test('every text tool page passes axe and has an example', async ({ page }) => {
    test.setTimeout(180_000);
    const w = watch(page);
    for (const slug of SLUGS) {
      await openTool(page, slug);
      const ex = page.getByRole('button', { name: 'Try an example' });
      await expect(ex, slug).toHaveCount(1);
      await ex.click();
      await page.waitForTimeout(300);
      await expectNoA11yViolations(page);
    }
    w.check();
  });
});
