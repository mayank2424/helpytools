import { test, expect, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { unzipSync } from 'fflate';
import { openTool, drop, fixture, downloadResult, readDownload, watchErrors, toolError, expectNoA11yViolations, watchExternal, expectNoHorizontalScroll } from './helpers';

const F = (n: string) => fixture(`pdf/${n}`);

/** Text of each page, read with pdf.js in Node. */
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

const run = async (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).click();

/** Watch errors and third-party requests for the whole test; assert at the end. */
function guard(page: Page) {
  const errors = watchErrors(page);
  const external = watchExternal(page);
  return () => { expect(errors).toEqual([]); expect(external).toEqual([]); };
}

async function zipEntries(buf: Buffer): Promise<Record<string, Uint8Array>> { return unzipSync(new Uint8Array(buf)); }

test.describe('pdf', () => {
  test.describe.configure({ timeout: 90_000 });

  test('merge-pdf merges in the chosen order @mobile', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'merge-pdf');
    await drop(page, [F('multi.pdf'), F('short.pdf')]);
    await expect(page.getByText('2 files, 12 pages in the merged PDF.')).toBeVisible();
    await page.getByRole('button', { name: 'Move short.pdf up' }).click();
    await page.getByLabel('Pages').nth(1).fill('1-2');
    await expect(page.getByText('2 files, 5 pages in the merged PDF.')).toBeVisible();
    await expectNoHorizontalScroll(page);
    await run(page, 'Merge PDFs');
    const buf = await readDownload(await downloadResult(page));
    const text = await pdfText(buf);
    expect(text.length).toBe(5);
    expect(text[0]).toContain('Alpha 1');
    expect(text[3]).toContain('Page 1');
    expect(text[4]).toContain('Page 2');
    done();
  });

  test('merge-pdf reorders by keyboard', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'merge-pdf');
    await drop(page, [F('multi.pdf'), F('short.pdf')]);
    await page.getByRole('button', { name: /^Move short\.pdf\. Use the arrow keys/ }).focus();
    await page.keyboard.press('ArrowUp');
    await expect(page.locator('.pdfx-file').first()).toContainText('short.pdf');
    done();
  });

  test('split-pdf by ranges gives one file per part', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'split-pdf');
    await drop(page, F('multi.pdf'));
    await page.getByRole('button', { name: 'Ranges' }).click();
    await page.getByLabel('Ranges (one file per part)').fill('1-3,5,8-');
    await expect(page.getByText(/^3 files: 1-3 · 5 · 8-9/)).toBeVisible();
    await run(page, 'Split PDF');
    const zip = await zipEntries(await readDownload(await downloadResult(page)));
    expect(Object.keys(zip).sort()).toEqual(['multi-p1-3.pdf', 'multi-p5.pdf', 'multi-p8-9.pdf']);
    expect((await PDFDocument.load(zip['multi-p8-9.pdf'])).getPageCount()).toBe(2);
    expect((await pdfText(zip['multi-p5.pdf']))[0]).toContain('Page 5');
    done();
  });

  test('split-pdf by size and every N pages', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'split-pdf');
    await drop(page, F('big.pdf'));
    await page.getByRole('button', { name: 'Every N pages' }).click();
    await page.getByLabel('Pages per part').fill('100');
    await run(page, 'Split PDF');
    const zip = await zipEntries(await readDownload(await downloadResult(page)));
    expect(Object.keys(zip).length).toBe(3);
    await page.getByRole('button', { name: 'By size' }).click();
    await page.getByLabel('Largest part, in MB').fill('3 KB');
    await run(page, 'Split PDF');
    const zip2 = await zipEntries(await readDownload(await downloadResult(page)));
    const sizes = Object.values(zip2).map((b) => b.length);
    expect(sizes.length).toBeGreaterThan(3);
    let pages = 0;
    for (const b of Object.values(zip2)) pages += (await PDFDocument.load(b)).getPageCount();
    expect(pages).toBe(300);
    done();
  });

  test('extract-pdf-pages by typed range', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'extract-pdf-pages');
    await drop(page, F('multi.pdf'));
    await page.getByLabel('Pages to extract').fill('4,2');
    await expect(page.getByText('2 of 9 pages selected.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Page 4', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await run(page, 'Extract 2 pages');
    const text = await pdfText(await readDownload(await downloadResult(page)));
    expect(text.map((t) => t.split(' ').slice(0, 2).join(' '))).toEqual(['Page 2', 'Page 4']);
    done();
  });

  test('delete-pdf-pages by clicking thumbnails', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'delete-pdf-pages');
    await drop(page, F('multi.pdf'));
    await page.getByRole('button', { name: 'Page 1', exact: true }).click();
    await page.getByRole('button', { name: 'Page 3', exact: true }).click({ modifiers: ['Shift'] });
    await expect(page.getByLabel('Pages to delete')).toHaveValue('1-3');
    await run(page, 'Delete 3 pages');
    const text = await pdfText(await readDownload(await downloadResult(page)));
    expect(text.length).toBe(6);
    expect(text[0]).toContain('Page 4');
    done();
  });

  test('delete-pdf-pages refuses to delete every page', async ({ page }) => {
    await openTool(page, 'delete-pdf-pages');
    await drop(page, F('short.pdf'));
    await page.getByRole('button', { name: 'Select all' }).click();
    await run(page, 'Delete 3 pages');
    await expect(toolError(page)).toContainText('at least one page');
  });

  test('organize-pdf: keyboard move, rotate, duplicate, blank, delete @mobile', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'organize-pdf');
    await drop(page, F('short.pdf'));
    const first = page.getByRole('button', { name: /^Page 1, position 1 of 3/ });
    await first.focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('button', { name: /^Page 1, position 2 of 3/ })).toBeFocused();
    const cards = page.locator('.pdfx-card');
    await cards.nth(0).getByRole('button', { name: 'Rotate right' }).click();
    await cards.nth(2).getByRole('button', { name: 'Duplicate page' }).click();
    await cards.nth(0).getByRole('button', { name: 'Insert a blank page after' }).click();
    await cards.nth(1).getByRole('button', { name: 'Delete page' }).click();
    await expect(cards).toHaveCount(4);
    await expectNoHorizontalScroll(page);
    await run(page, 'Save PDF');
    const buf = await readDownload(await downloadResult(page));
    const doc = await PDFDocument.load(buf);
    expect(doc.getPageCount()).toBe(4);
    expect(doc.getPage(0).getRotation().angle).toBe(90);
    const text = await pdfText(buf);
    expect(text.map((t) => t.split(' ').slice(0, 2).join(' '))).toEqual(['Alpha 2', 'Alpha 1', 'Alpha 3', 'Alpha 3']);
    done();
  });

  test('organize-pdf stays responsive with 300 pages', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'organize-pdf');
    await drop(page, F('big.pdf'));
    await expect(page.locator('.pdfx-card')).toHaveCount(300, { timeout: 30_000 });
    await expect(page.locator('canvas[data-rendered="true"]').first()).toBeVisible();
    const rendered = await page.locator('canvas[data-rendered]').count();
    expect(rendered).toBeLessThan(120);
    await page.getByRole('button', { name: 'Reverse order' }).click();
    await run(page, 'Save PDF');
    const text = await pdfText(await readDownload(await downloadResult(page)));
    expect(text[0]).toBe('Big 300');
    done();
  });

  test('pdf-to-jpg renders selected pages at the chosen DPI', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'pdf-to-jpg');
    await drop(page, F('multi.pdf'));
    await page.getByLabel('Pages to convert').fill('1-2');
    await page.getByLabel('Resolution').selectOption('72');
    await run(page, 'Convert to JPG');
    const zip = await zipEntries(await readDownload(await downloadResult(page)));
    expect(Object.keys(zip).sort()).toEqual(['multi-p1.jpg', 'multi-p2.jpg']);
    const jpg = zip['multi-p1.jpg'];
    expect([jpg[0], jpg[1]]).toEqual([0xff, 0xd8]);
    // Find the SOF0 marker for the size.
    let i = 2;
    while (i < jpg.length && !(jpg[i] === 0xff && (jpg[i + 1] === 0xc0 || jpg[i + 1] === 0xc2))) i += 2 + ((jpg[i + 2] << 8) | jpg[i + 3]);
    expect([(jpg[i + 7] << 8) | jpg[i + 8], (jpg[i + 5] << 8) | jpg[i + 6]]).toEqual([612, 792]);
    await page.getByRole('button', { name: 'PNG' }).click();
    await page.getByLabel('Pages to convert').fill('3');
    await run(page, 'Convert to PNG');
    const png = await readDownload(await downloadResult(page));
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect(png.readUInt32BE(16)).toBe(612);
    done();
  });

  test('images-to-pdf puts each image on a page', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'images-to-pdf');
    await drop(page, [F('photo.jpg'), F('tall.png'), F('wide.webp')]);
    await expect(page.getByRole('img', { name: 'wide.webp' })).toBeVisible();
    await page.getByRole('button', { name: 'Move wide.webp earlier' }).click();
    await run(page, 'Make PDF');
    const doc = await PDFDocument.load(await readDownload(await downloadResult(page)));
    expect(doc.getPageCount()).toBe(3);
    const sizes = doc.getPages().map((p) => [Math.round(p.getWidth()), Math.round(p.getHeight())]);
    expect(sizes).toEqual([[842, 595], [842, 595], [595, 842]]);
    done();
  });

  test('images-to-pdf explains HEIC and bad images', async ({ page }) => {
    await openTool(page, 'images-to-pdf');
    await drop(page, F('notes.txt'));
    await expect(toolError(page)).toContainText('not a supported image');
  });

  test('sign-pdf types, places and saves a signature with a date @mobile', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'sign-pdf');
    await drop(page, F('short.pdf'));
    await page.getByRole('button', { name: 'Type' }).click();
    await page.getByLabel('Type your name').fill('Ada Lovelace');
    await run(page, 'Save signature');
    await page.getByRole('checkbox', { name: "Add today's date under each signature" }).check();
    await run(page, 'Place on this page');
    const box = page.locator('.pdfx-box').first();
    await expect(box).toBeVisible();
    await box.focus();
    await page.keyboard.press('ArrowDown');
    await page.getByLabel('Page', { exact: true }).selectOption('2');
    await run(page, 'Place on this page');
    await expect(page.getByText('2 signatures placed.')).toBeVisible();
    await expectNoHorizontalScroll(page);
    await run(page, 'Save signed PDF');
    const buf = await readDownload(await downloadResult(page));
    const doc = await PDFDocument.load(buf);
    for (const i of [0, 1]) {
      const xo = doc.getPage(i).node.Resources()!.get(doc.context.obj('XObject') as never);
      expect(String(xo)).toContain('/Image');
    }
    const text = await pdfText(buf);
    expect(text[0]).toMatch(/\d{4}-\d{2}-\d{2}/);
    done();
  });

  test('fill-pdf-form fills every field type and flattens', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'fill-pdf-form');
    await drop(page, F('form.pdf'));
    await expect(page.getByText('6 fields found.')).toBeVisible();
    await page.getByLabel('Full name').fill('Ada Lovelace');
    await page.getByLabel('Email').fill('ada@example.com');
    await page.getByRole('checkbox', { name: 'Agree' }).check();
    await page.getByRole('radio', { name: 'pro' }).check();
    await page.getByLabel('Country').selectOption('Japan');
    await run(page, 'Save filled PDF');
    const form = (await PDFDocument.load(await readDownload(await downloadResult(page)))).getForm();
    expect(form.getTextField('full_name').getText()).toBe('Ada Lovelace');
    expect(form.getCheckBox('agree').isChecked()).toBe(true);
    expect(form.getRadioGroup('plan').getSelected()).toBe('pro');
    expect(form.getDropdown('country').getSelected()).toEqual(['Japan']);
    await page.getByRole('checkbox', { name: /Flatten the form/ }).check();
    await run(page, 'Save filled PDF');
    const flat = await readDownload(await downloadResult(page));
    expect((await PDFDocument.load(flat)).getForm().getFields().length).toBe(0);
    expect((await pdfText(flat))[0]).toContain('Ada Lovelace');
    done();
  });

  test('fill-pdf-form explains a PDF without fields', async ({ page }) => {
    await openTool(page, 'fill-pdf-form');
    await drop(page, F('short.pdf'));
    await expect(toolError(page)).toContainText('has no fillable form fields');
  });

  test('add-page-numbers with skip first page', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'add-page-numbers');
    await drop(page, [F('multi.pdf'), F('mixed.pdf')]);
    await page.getByRole('checkbox', { name: 'Skip the first page (cover)' }).check();
    await run(page, 'Add page numbers');
    const zip = await zipEntries(await readDownload(await downloadResult(page)));
    const t = await pdfText(zip['multi-numbered.pdf']);
    expect(t[0]).not.toContain('of 8');
    expect(t[1]).toContain('Page 1 of 8');
    expect(t[8]).toContain('Page 8 of 8');
    const m = await pdfText(zip['mixed-numbered.pdf']);
    expect(m[1]).toContain('Page 1 of 2');
    done();
  });

  test('watermark-pdf stamps text on chosen pages', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'watermark-pdf');
    await drop(page, F('multi.pdf'));
    await page.getByLabel('Watermark text').fill('DRAFT COPY');
    await page.getByLabel('Pages').fill('2-3');
    await page.getByRole('checkbox', { name: 'Tile across the page' }).check();
    await run(page, 'Add watermark');
    const t = await pdfText(await readDownload(await downloadResult(page)));
    expect(t[0]).not.toContain('DRAFT COPY');
    expect(t[1]).toContain('DRAFT COPY');
    // Tiled: several copies, some clipped at the page edge (pdf.js only returns the visible part).
    expect((t[2].match(/DRAFT|COPY/g) || []).length).toBeGreaterThanOrEqual(4);
    done();
  });

  test('watermark-pdf with an image', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'watermark-pdf');
    await drop(page, F('short.pdf'));
    await page.getByRole('button', { name: 'Image', exact: true }).click();
    const chooser = page.waitForEvent('filechooser');
    await run(page, 'Choose PNG or JPG');
    await (await chooser).setFiles(F('signature.png'));
    await run(page, 'Add watermark');
    const doc = await PDFDocument.load(await readDownload(await downloadResult(page)));
    expect(String(doc.getPage(0).node.Resources()!.get(doc.context.obj('XObject') as never))).toContain('/Image');
    done();
  });

  test('pdf-header-footer fills tokens', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'pdf-header-footer');
    await drop(page, F('multi.pdf'));
    await page.getByLabel('Header left').fill('{file} report');
    await page.getByLabel('Header right').fill('{title}');
    await run(page, 'Add header and footer');
    const t = await pdfText(await readDownload(await downloadResult(page)));
    expect(t[2]).toContain('multi report');
    expect(t[2]).toContain('Nine pages');
    expect(t[2]).toContain('Page 3 of 9');
    done();
  });

  test('crop-pdf sets the crop box from margins', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'crop-pdf');
    await drop(page, F('mixed.pdf'));
    await expect(page.locator('.pdfx-box--crop')).toBeVisible();
    for (const s of ['Top', 'Right', 'Bottom', 'Left']) await page.getByLabel(`${s} margin (mm)`).fill('10');
    await page.getByLabel('Top margin (mm)').fill('20');
    await run(page, 'Crop PDF');
    const doc = await PDFDocument.load(await readDownload(await downloadResult(page)));
    const mm = 72 / 25.4;
    const c0 = doc.getPage(0).getCropBox();
    expect(c0.width).toBeCloseTo(612 - 20 * mm, 1);
    expect(c0.height).toBeCloseTo(792 - 30 * mm, 1);
    expect(c0.y).toBeCloseTo(10 * mm, 1);
    // Rotated page: visual top margin lands on the page's left edge.
    const c1 = doc.getPage(1).getCropBox();
    expect(c1.x).toBeCloseTo(20 * mm, 1);
    expect(c1.width).toBeCloseTo(612 - 30 * mm, 1);
    done();
  });

  test('pdf-n-up 2-up and booklet', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'pdf-n-up');
    await drop(page, F('multi.pdf'));
    await run(page, 'Make layout');
    let buf = await readDownload(await downloadResult(page));
    let doc = await PDFDocument.load(buf);
    expect(doc.getPageCount()).toBe(5);
    expect(doc.getPage(0).getWidth()).toBeGreaterThan(doc.getPage(0).getHeight());
    let t = await pdfText(buf);
    expect(t[0]).toMatch(/Page 1 .*Page 2/);
    await page.getByLabel('Layout').selectOption('booklet');
    await expect(page.getByText(/3 sheets printed on both sides \(6 sides\)\. 3 blank pages added\./)).toBeVisible();
    await run(page, 'Make layout');
    buf = await readDownload(await downloadResult(page));
    doc = await PDFDocument.load(buf);
    expect(doc.getPageCount()).toBe(6);
    t = await pdfText(buf);
    expect(t[1]).toMatch(/Page 2 .*Page 11|Page 2/);
    expect(t[0]).toContain('Page 1');
    done();
  });

  test('pdf-metadata edits and removes metadata', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'pdf-metadata');
    await drop(page, F('multi.pdf'));
    await expect(page.getByLabel('Title')).toHaveValue('Nine pages');
    await expect(page.getByLabel('Author')).toHaveValue('fnrow tests');
    await page.getByLabel('Title').fill('Quarterly report');
    await page.getByLabel('Keywords (comma separated)').fill('tax, 2026');
    await run(page, 'Save changes');
    let doc = await PDFDocument.load(await readDownload(await downloadResult(page)), { updateMetadata: false });
    expect(doc.getTitle()).toBe('Quarterly report');
    expect(doc.getKeywords()).toBe('tax 2026');
    expect(doc.getAuthor()).toBe('fnrow tests');
    await run(page, 'Remove all metadata');
    doc = await PDFDocument.load(await readDownload(await downloadResult(page)), { updateMetadata: false });
    expect(doc.getTitle()).toBeUndefined();
    expect(doc.getAuthor()).toBeUndefined();
    expect(doc.getCreationDate()).toBeUndefined();
    done();
  });

  test('pdf-to-text gives Markdown with paragraphs', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'pdf-to-text');
    await drop(page, F('multi.pdf'));
    await page.getByRole('button', { name: 'Markdown' }).click();
    await run(page, 'Extract text');
    const md = (await readDownload(await downloadResult(page))).toString();
    expect(md).toContain('# Nine pages');
    expect(md).toContain('## Page 1');
    expect(md).toContain('### Page 1');
    expect(md).toContain('The first paragraph talks about ledgers and paper. It wraps onto a second line here.\n\nA second paragraph starts after a gap.');
    await expect(page.getByRole('region', { name: 'Result' })).toBeVisible();
    done();
  });

  test('pdf-to-text says a scan has no text', async ({ page }) => {
    await openTool(page, 'pdf-to-text');
    await drop(page, F('scan.pdf'));
    await run(page, 'Extract text');
    await expect(page.locator('[data-tool-result]')).toContainText('look like scans');
  });

  test('compare-pdf highlights changed words', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'compare-pdf');
    await drop(page, [F('compare-a.pdf'), F('compare-b.pdf')]);
    await run(page, 'Compare');
    await expect(page.locator('ins').filter({ hasText: 'twelve' })).toBeVisible();
    await expect(page.locator('del').filter({ hasText: 'ten' })).toBeVisible();
    const rep = (await readDownload(await downloadResult(page))).toString();
    expect(rep).toContain('[-ten-]{+twelve+}');
    expect(rep).toContain('Page 2: no change');
    done();
  });

  test('compare-pdf needs two files', async ({ page }) => {
    await openTool(page, 'compare-pdf');
    await drop(page, F('compare-a.pdf'));
    await run(page, 'Compare');
    await expect(toolError(page)).toContainText('exactly two PDFs');
  });

  const WAVE1 = ['merge-pdf', 'split-pdf', 'extract-pdf-pages', 'delete-pdf-pages', 'organize-pdf', 'pdf-to-jpg', 'sign-pdf', 'fill-pdf-form', 'add-page-numbers', 'watermark-pdf', 'pdf-header-footer', 'crop-pdf', 'pdf-n-up', 'pdf-metadata', 'pdf-to-text', 'compare-pdf'];
  for (const slug of WAVE1) {
    test(`${slug} rejects corrupt, locked and non-PDF files`, async ({ page }) => {
      const errors = watchErrors(page);
      await openTool(page, slug);
      await drop(page, F('notes.txt'));
      await expect(toolError(page)).toContainText('is not a PDF');
      await drop(page, F('corrupt.pdf'));
      await expect(toolError(page)).toContainText('could not be read as a PDF');
      await drop(page, F('locked.pdf'));
      await expect(toolError(page)).toContainText('password protected');
      expect(errors).toEqual([]);
    });
  }
});
