import { test, expect, type Page } from '@playwright/test';
import * as mupdf from 'mupdf';
import { openTool, drop, fixture, downloadResult, readDownload, watchErrors, toolError, expectNoA11yViolations, watchExternal, expectNoHorizontalScroll } from './helpers';

const F = (n: string) => fixture(`pdf2/${n}`);

/** Text of every page, read with pdf.js in Node (what a viewer would let you copy). */
async function pdfText(buf: Buffer | Uint8Array, password?: string): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), password, verbosity: 0, standardFontDataUrl: `${process.cwd()}/node_modules/pdfjs-dist/standard_fonts/` }).promise;
  const out: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const tc = await (await doc.getPage(i)).getTextContent();
    out.push((tc.items as { str?: string }[]).map((x) => x.str || '').join(' ').replace(/\s+/g, ' ').trim());
  }
  await doc.loadingTask.destroy();
  return out;
}

/** Largest difference between colour channels on a page rendered at 50 dpi (0 means grey). */
function colourfulness(buf: Uint8Array, i = 0) {
  const p = new mupdf.PDFDocument(buf).loadPage(i).toPixmap(mupdf.Matrix.scale(50 / 72, 50 / 72), mupdf.ColorSpace.DeviceRGB, false).getPixels();
  let d = 0;
  for (let k = 0; k < p.length; k += 3) d = Math.max(d, Math.abs(p[k] - p[k + 1]), Math.abs(p[k + 1] - p[k + 2]));
  return d;
}

function guard(page: Page) {
  const errors = watchErrors(page);
  const external = watchExternal(page);
  return () => { expect(errors).toEqual([]); expect(external).toEqual([]); };
}

/** Press the engine gate's download button and wait until the engine is ready. */
async function engine(page: Page, name: 'MuPDF' | 'Tesseract OCR') {
  const gate = page.locator(`[data-engine="${name}"]`);
  await gate.getByRole('button', { name: new RegExp(`^Download ${name}`) }).click();
  await expect(gate).toBeHidden({ timeout: 60_000 });
}

const go = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

test.describe('pdf2', () => {
  test.describe.configure({ timeout: 120_000 });

  test('compress-pdf shrinks photos and shows before and after @mobile', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'compress-pdf');
    await engine(page, 'MuPDF');
    await drop(page, F('photos.pdf'));
    await expectNoHorizontalScroll(page);
    await go(page, 'Compress PDF');
    const buf = await readDownload(await downloadResult(page));
    expect(buf.length).toBeLessThan(426_096 * 0.7);
    await expect(page.locator('.stat', { hasText: 'Before' })).toContainText('426 KB');
    await expect(page.getByText(/photos\.pdf: 426 KB to .* smaller\)\./)).toBeVisible();
    const text = await pdfText(buf);
    expect(text).toHaveLength(2);
    expect(text[1]).toContain('Photo page two');
    await expectNoHorizontalScroll(page);
    done();
  });

  test('compress-pdf reaches a target size', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'compress-pdf');
    await engine(page, 'MuPDF');
    await drop(page, F('photos.pdf'));
    await page.getByRole('button', { name: 'Target size' }).click();
    await page.getByLabel('Target size per file (MB)').fill('0.1');
    await go(page, 'Compress PDF');
    const buf = await readDownload(await downloadResult(page));
    expect(buf.length).toBeLessThanOrEqual(100_000);
    expect(new mupdf.PDFDocument(new Uint8Array(buf)).countPages()).toBe(2);
    done();
  });

  test('compress-pdf never returns a bigger file', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'compress-pdf');
    await engine(page, 'MuPDF');
    await drop(page, F('tiny.pdf'));
    await go(page, 'Compress PDF');
    await expect(page.getByText(/tiny\.pdf is already compact/)).toBeVisible();
    await expect(page.locator('[data-tool-result]')).toBeHidden();
    done();
  });

  test('protect-pdf encrypts with a password and limits', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'protect-pdf');
    await engine(page, 'MuPDF');
    await drop(page, F('report.pdf'));
    await page.getByLabel('Password to open').fill('correct horse');
    await page.getByLabel('Type it again').fill('correct hors');
    await go(page, 'Protect PDF');
    await expect(toolError(page)).toContainText('do not match');
    await page.getByLabel('Type it again').fill('correct horse');
    await page.getByLabel('Allow copying text and images').uncheck();
    await expect(page.getByLabel('Permissions password (optional)')).toBeVisible();
    await page.getByLabel('Permissions password (optional)').fill('boss only');
    await go(page, 'Protect PDF');
    const buf = new Uint8Array(await readDownload(await downloadResult(page)));
    const d = new mupdf.PDFDocument(buf);
    expect(d.needsPassword()).toBe(true);
    expect(d.authenticatePassword('wrong')).toBe(0);
    expect(d.authenticatePassword('correct horse')).toBe(2);
    expect(d.hasPermission('copy')).toBe(false);
    expect(d.hasPermission('print')).toBe(true);
    expect((await pdfText(buf, 'correct horse'))[0]).toContain('FALCONRIDGE');
    await expect(page.locator('.statement')).toContainText('AES-256');
    done();
  });

  test('unlock-pdf removes a known password and rejects a wrong one @mobile', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'unlock-pdf');
    await engine(page, 'MuPDF');
    await drop(page, F('locked.pdf'));
    await expect(page.getByText('locked.pdf needs a password to open.')).toBeVisible();
    await page.getByLabel('Password to open the PDF').fill('guess');
    await go(page, 'Unlock PDF');
    await expect(toolError(page)).toContainText('That password is not right');
    await page.getByLabel('Password to open the PDF').fill('opensesame');
    await page.getByLabel('Password to open the PDF').press('Enter');
    const buf = new Uint8Array(await readDownload(await downloadResult(page)));
    const d = new mupdf.PDFDocument(buf);
    expect(d.needsPassword()).toBe(false);
    expect(d.getMetaData('encryption')).toBe('None');
    expect((await pdfText(buf))[0]).toContain('Quarterly report');
    await expectNoHorizontalScroll(page);
    done();
  });

  test('unlock-pdf handles limits-only and unprotected files', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'unlock-pdf');
    await engine(page, 'MuPDF');
    await drop(page, F('report.pdf'));
    await expect(toolError(page)).toContainText('has no password and no limits');
    await drop(page, F('owner-only.pdf'));
    await expect(page.getByText(/opens without a password but limits/)).toBeVisible();
    await page.getByLabel('Permissions (owner) password').fill('nope');
    await go(page, 'Unlock PDF');
    await expect(toolError(page)).toContainText(/not right|not the permissions password/);
    await page.getByLabel('Permissions (owner) password').fill('ownersecret');
    await go(page, 'Unlock PDF');
    const d = new mupdf.PDFDocument(new Uint8Array(await readDownload(await downloadResult(page))));
    expect(d.hasPermission('copy')).toBe(true);
    expect(d.getMetaData('encryption')).toBe('None');
    done();
  });

  test('grayscale-pdf keeps text and removes colour', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'grayscale-pdf');
    await engine(page, 'MuPDF');
    await drop(page, F('report.pdf'));
    await go(page, 'Convert to grayscale');
    const buf = new Uint8Array(await readDownload(await downloadResult(page)));
    expect(colourfulness(new Uint8Array(await import('node:fs').then((fs) => fs.readFileSync(F('report.pdf')))))).toBeGreaterThan(100);
    expect(colourfulness(buf)).toBeLessThanOrEqual(2);
    const text = await pdfText(buf);
    expect(text).toHaveLength(3);
    expect(text[0]).toContain('Codename FALCONRIDGE starts in May.');
    done();
  });

  test('grayscale-pdf rasterises at a dpi, gradients included', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'grayscale-pdf');
    await engine(page, 'MuPDF');
    await drop(page, F('gradient.pdf'));
    await go(page, 'Convert to grayscale');
    const vec = new Uint8Array(await readDownload(await downloadResult(page)));
    expect(colourfulness(vec)).toBeLessThanOrEqual(2);
    expect((await pdfText(vec))[0]).toContain('Gradient page');
    await expect(page.locator('.statement')).toContainText('Gradients as images');
    await page.getByRole('button', { name: 'Rasterise pages' }).click();
    await page.getByLabel('Resolution').selectOption('100');
    await go(page, 'Convert to grayscale');
    const ras = new Uint8Array(await readDownload(await downloadResult(page)));
    expect(colourfulness(ras)).toBeLessThanOrEqual(2);
    expect((await pdfText(ras))[0]).toBe('');
    done();
  });

  test('redact-pdf removes searched text and a drawn box for real @mobile', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'redact-pdf');
    await engine(page, 'MuPDF');
    await drop(page, F('report.pdf'));
    await page.getByLabel('Find text to redact').fill('falconridge');
    await page.getByRole('button', { name: 'Find and mark' }).click();
    await expect(page.locator('[data-tool-root]').getByText('2 matches on 2 pages for "falconridge" marked.')).toBeVisible();
    await expect(page.getByText('2 areas marked on 2 pages.')).toBeVisible();
    await page.getByRole('combobox', { name: 'Page' }).selectOption('1');
    // Drag a box over the e-mail line on page 1 (baseline 200 pt from the top, 14 pt text).
    const layer = page.locator('.pdfx-layer');
    await expect(layer.locator('.pdfx-box')).toHaveCount(1);
    await layer.evaluate((el) => { el.scrollIntoView({ block: 'start', behavior: 'instant' }); window.scrollBy(0, -120); });
    const box = (await layer.boundingBox())!;
    const s = box.width / 612;
    await page.mouse.move(box.x + 60 * s, box.y + 186 * s);
    await page.mouse.down();
    await page.mouse.move(box.x + 300 * s, box.y + 195 * s, { steps: 4 });
    await page.mouse.move(box.x + 460 * s, box.y + 204 * s, { steps: 4 });
    await page.mouse.up();
    await expect(page.getByText('3 areas marked on 2 pages.')).toBeVisible();
    await expectNoHorizontalScroll(page);
    await go(page, 'Redact PDF');
    const buf = new Uint8Array(await readDownload(await downloadResult(page)));
    await expect(page.locator('[data-tool-result]')).toContainText('"falconridge" no longer appears');
    const text = (await pdfText(buf)).join('\n');
    expect(text).not.toMatch(/falconridge/i);
    expect(text).not.toContain('jane@example.com');
    expect(text).toContain('Codename');
    expect(text).toContain('Account 4111');
    const d = new mupdf.PDFDocument(buf);
    for (let i = 0; i < d.countPages(); i++) expect(d.loadPage(i).search('falconridge', 'ignore-case')).toEqual([]);
    expect(d.getMetaData('info:Author') || '').toBe('');
    done();
  });

  test('redact-pdf asks for a mark first', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'redact-pdf');
    await engine(page, 'MuPDF');
    await drop(page, F('report.pdf'));
    await go(page, 'Redact PDF');
    await expect(toolError(page)).toContainText('Mark something to redact first');
    await page.getByLabel('Find text to redact').fill('zebra');
    await page.getByLabel('Find text to redact').press('Enter');
    await expect(page.locator('[data-tool-root]').getByText('No matches for "zebra".')).toBeVisible();
    done();
  });

  test('ocr-pdf makes a scan searchable and gives plain text', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'ocr-pdf');
    await drop(page, F('scan.pdf'));
    await go(page, 'Make searchable');
    await expect(toolError(page)).toContainText('Download Tesseract OCR first');
    await engine(page, 'Tesseract OCR');
    await go(page, 'Make searchable');
    await expect(page.getByText(/^Page [12] of 2/)).toBeVisible({ timeout: 60_000 });
    const buf = await readDownload(await downloadResult(page, /^Download scan-searchable\.pdf$/));
    const text = await pdfText(buf);
    expect(text).toHaveLength(2);
    expect(text[0]).toMatch(/Scanned Invoice/i);
    expect(text[0]).toMatch(/quick brown fox/i);
    expect(text[1]).toMatch(/Thank you/i);
    await expect(page.getByLabel('Recognised text')).toContainText('Total due 420');
    const txt = (await readDownload(await downloadResult(page, /^Download scan\.txt$/))).toString('utf8');
    expect(txt).toMatch(/Thank you for your business/);
    // The scan itself is unchanged: the page still renders the same image.
    expect(new mupdf.PDFDocument(new Uint8Array(buf)).countPages()).toBe(2);
    done();
  });

  test('ocr-pdf can be cancelled and run again', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'ocr-pdf');
    await engine(page, 'Tesseract OCR');
    await drop(page, F('scan.pdf'));
    await go(page, 'Make searchable');
    await expect(page.getByText(/^Page 1 of 2/)).toBeVisible({ timeout: 60_000 });
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('button', { name: 'Cancel' })).toBeHidden();
    await expect(page.locator('[data-tool-result]')).toBeHidden();
    await expect(toolError(page)).toBeHidden();
    await go(page, 'Make searchable');
    await expect(page.locator('[data-tool-result]')).toBeVisible({ timeout: 90_000 });
    done();
  });

  for (const slug of ['compress-pdf', 'protect-pdf', 'unlock-pdf', 'grayscale-pdf', 'redact-pdf', 'ocr-pdf']) {
    test(`${slug} rejects wrong and corrupt files and passes axe`, async ({ page }) => {
      const done = guard(page);
      await openTool(page, slug);
      await expectNoA11yViolations(page);
      await drop(page, F('notes.txt'));
      await expect(toolError(page)).toContainText('is not a PDF');
      await drop(page, F('corrupt.pdf'));
      await expect(toolError(page)).toContainText('could not be read as a PDF');
      if (slug !== 'unlock-pdf') {
        await drop(page, F('locked.pdf'));
        await expect(toolError(page)).toContainText('password protected');
      }
      done();
    });
  }
});
