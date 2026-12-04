import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openTool, drop, fixture, watchErrors, toolError, expectNoHorizontalScroll, watchExternal } from './helpers';

const F = (name: string) => fixture(`dev/${name}`);

async function start(page: Page, slug: string) {
  const errors = watchErrors(page);
  const external = watchExternal(page);
  await openTool(page, slug);
  return { errors, external };
}

function clean({ errors, external }: { errors: string[]; external: string[] }) {
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
}

test.describe('dev: color-converter', () => {
  test('converts between formats and flags out of gamut @mobile', async ({ page }) => {
    const w = await start(page, 'color-converter');
    await page.getByLabel('HEX', { exact: true }).fill('tomato');
    await expect(page.getByLabel('RGB', { exact: true })).toHaveValue('rgb(255, 99, 71)');
    await expect(page.getByLabel('HSL', { exact: true })).toHaveValue('hsl(9.1, 100%, 63.9%)');
    await expect(page.getByLabel('OKLCH', { exact: true })).toHaveValue('oklch(69.62% 0.1955 32.32)');
    await expect(page.getByLabel('CSS colour name')).toHaveText('tomato');
    await page.getByLabel('OKLCH', { exact: true }).fill('oklch(0.9 0.37 145)');
    await expect(page.getByLabel('HEX', { exact: true })).toHaveValue('#00ff00');
    await expect(page.locator('[data-tool-root]').getByText('outside the sRGB range')).toBeVisible();
    await page.getByLabel('RGB', { exact: true }).fill('rgb(0 128 255 / 50%)');
    await expect(page.getByLabel('HEX', { exact: true })).toHaveValue('#0080ff80');
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('explains text that is not a colour', async ({ page }) => {
    const w = await start(page, 'color-converter');
    await page.getByLabel('HEX', { exact: true }).fill('blurple');
    await expect(toolError(page)).toHaveText('"blurple" is not a colour. Use a hex code like #1b1a17, rgb(), hsl(), oklch() or a CSS colour name.');
    await page.getByLabel('HEX', { exact: true }).fill('#336699');
    await expect(toolError(page)).toBeHidden();
    await expect(page.getByLabel('HSL', { exact: true })).toHaveValue('hsl(210, 50%, 40%)');
    clean(w);
  });
});

test.describe('dev: contrast-checker', () => {
  test('ratio, pass and fail, suggestion and swap', async ({ page }) => {
    const w = await start(page, 'contrast-checker');
    await page.getByLabel('Text colour', { exact: true }).fill('#777777');
    await page.getByLabel('Background colour', { exact: true }).fill('#ffffff');
    await expect(page.getByLabel('Contrast ratio')).toHaveText('4.47:1');
    const row = (name: string) => page.getByRole('row').filter({ has: page.getByRole('cell', { name, exact: true }) });
    await expect(row('AA normal text')).toContainText('Fail');
    await expect(row('AA large text')).toContainText('Pass');
    await page.getByRole('button', { name: 'AA: use #767676' }).click();
    await expect(page.getByLabel('Contrast ratio')).toHaveText('4.54:1');
    await expect(row('AA normal text')).toContainText('Pass');
    await page.getByRole('button', { name: 'Swap' }).click();
    await expect(page.getByLabel('Text colour', { exact: true })).toHaveValue('#ffffff');
    await expect(page.getByLabel('Contrast ratio')).toHaveText('4.54:1');
    clean(w);
  });

  test('bad colour shows a plain message', async ({ page }) => {
    const w = await start(page, 'contrast-checker');
    await page.getByLabel('Background colour', { exact: true }).fill('nope');
    await expect(toolError(page)).toHaveText('"nope" is not a colour. Use a hex code like #1b1a17, rgb(), hsl(), oklch() or a CSS colour name.');
    clean(w);
  });
});

test.describe('dev: gradient-generator', () => {
  const css = (page: Page) => page.getByRole('region', { name: 'Gradient CSS' });
  test('builds, reorders and edits stops', async ({ page }) => {
    const w = await start(page, 'gradient-generator');
    await expect(css(page)).toHaveText('background: linear-gradient(135deg, #ff7a18 0%, #af002d 55%, #319197 100%);');
    await page.getByLabel('Angle (degrees)').fill('90');
    await page.getByRole('button', { name: 'Move stop 2 up' }).click();
    await expect(css(page)).toHaveText('background: linear-gradient(90deg, #af002d 55%, #ff7a18 0%, #319197 100%);');
    await page.getByRole('button', { name: 'Add stop' }).click();
    await expect(page.getByRole('group', { name: 'Stop 4' })).toBeVisible();
    await page.getByRole('button', { name: 'Remove stop 4' }).click();
    await page.getByRole('group', { name: 'Stop 1' }).getByLabel('Colour', { exact: true }).fill('rgba(0, 0, 0, 0.5)');
    await page.getByRole('button', { name: 'Radial' }).click();
    await expect(css(page)).toHaveText('background: radial-gradient(circle at center, #00000080 55%, #ff7a18 0%, #319197 100%);');
    const bg = await page.locator('.gg-preview').evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(bg).toContain('radial-gradient');
    clean(w);
  });

  test('bad stop colour and position', async ({ page }) => {
    const w = await start(page, 'gradient-generator');
    await page.getByRole('group', { name: 'Stop 2' }).getByLabel('Colour', { exact: true }).fill('nope');
    await expect(toolError(page)).toHaveText('Stop 2: "nope" is not a colour. Use a hex code like #1b1a17, rgb(), hsl(), oklch() or a CSS colour name.');
    await page.getByRole('group', { name: 'Stop 2' }).getByLabel('Colour', { exact: true }).fill('#000');
    await page.getByRole('group', { name: 'Stop 3' }).getByLabel('Position %').fill('150');
    await expect(toolError(page)).toHaveText('Stop 3: the position must be a number from 0 to 100.');
    clean(w);
  });
});

test.describe('dev: shadow-generator', () => {
  const css = (page: Page) => page.getByRole('region', { name: 'Box shadow CSS' });
  const layer = (page: Page, i: number) => page.getByRole('list', { name: 'Shadow layers' }).getByRole('listitem').nth(i);
  test('layers, inset and preview @mobile', async ({ page }) => {
    const w = await start(page, 'shadow-generator');
    await expect(css(page)).toHaveText('box-shadow:\n  0 1px 2px 0 rgba(27, 26, 23, 0.12),\n  0 8px 24px -4px rgba(27, 26, 23, 0.18);');
    await layer(page, 1).getByRole('button', { name: 'Remove layer 2' }).click();
    await layer(page, 0).getByLabel('Blur').fill('10');
    await layer(page, 0).getByText('Inset').click();
    await expect(css(page)).toHaveText('box-shadow: inset 0 1px 10px 0 rgba(27, 26, 23, 0.12);');
    const shadow = await page.locator('.sg-box').evaluate((el) => getComputedStyle(el).boxShadow);
    expect(shadow).toContain('inset');
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('negative blur is explained', async ({ page }) => {
    const w = await start(page, 'shadow-generator');
    await layer(page, 0).getByLabel('Blur').fill('-5');
    await expect(toolError(page)).toHaveText('Layer 1: blur cannot be negative.');
    clean(w);
  });
});

test.describe('dev: qr-code-generator', () => {
  test('makes a QR code that reads back, PNG and SVG', async ({ page }) => {
    const w = await start(page, 'qr-code-generator');
    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(page.locator('.qg-info')).toHaveText('Version 2, 25 by 25 modules, level M, 22 bytes encoded.');
    await expect(page.getByRole('img', { name: 'QR code for https://helpytools.site' })).toBeVisible();
    const [svg] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download SVG' }).click()]);
    expect(svg.suggestedFilename()).toBe('qr-code.svg');
    const svgText = readFileSync((await svg.path())!, 'utf8');
    expect(svgText).toMatch(/^<svg[^>]+viewBox="0 0 33 33"/);
    const [png] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PNG' }).click()]);
    expect(png.suggestedFilename()).toBe('qr-code.png');
    const bytes = readFileSync((await png.path())!);
    expect(bytes.subarray(1, 4).toString()).toBe('PNG');
    expect(bytes.readUInt32BE(16)).toBe(512);
    // Read the downloaded PNG back with the reader.
    await openTool(page, 'qr-code-reader');
    await page.locator('[data-tool-root] input[type=file]').first().setInputFiles({ name: 'qr-code.png', mimeType: 'image/png', buffer: bytes });
    await expect(page.getByRole('region', { name: 'QR code contents' })).toHaveText('https://helpytools.site', { timeout: 30_000 });
    clean(w);
  });

  test('bad address, low contrast and too much data', async ({ page }) => {
    const w = await start(page, 'qr-code-generator');
    await page.getByLabel('Web address').fill('not a url');
    await expect(toolError(page)).toHaveText('"not a url" is not a web address. Enter something like https://example.com.');
    await page.getByLabel('Web address').fill('example.com');
    await expect(page.locator('.qg-info')).toHaveText('Version 2, 25 by 25 modules, level M, 19 bytes encoded.');
    await page.getByLabel('Foreground', { exact: true }).fill('#bbbbbb');
    await expect(page.locator('[data-tool-root]').getByText('Low contrast (1.91:1).', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Text', exact: true }).click();
    await page.getByLabel('Error correction').selectOption('H');
    await page.getByLabel('Text', { exact: true }).fill('x'.repeat(3000));
    await expect(toolError(page)).toHaveText('This is too much data for one QR code at this error correction level. Shorten the text or choose a lower level (L holds the most).');
    clean(w);
  });
});

test.describe('dev: qr-code-reader', () => {
  test('reads a QR code from an image @mobile', async ({ page }) => {
    const w = await start(page, 'qr-code-reader');
    await drop(page, F('d-qr.png'));
    await expect(page.getByRole('region', { name: 'QR code contents' })).toHaveText('https://fnrow.com/qr-code-reader', { timeout: 30_000 });
    await expect(page.locator('[data-tool-root]').getByText('This is a web address. Check it before you open it.')).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Found 1 code in d-qr.png.' })).toBeVisible();
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('reads EAN-13 and Code 128 barcodes', async ({ page }) => {
    const w = await start(page, 'qr-code-reader');
    await drop(page, F('d-ean13.png'));
    await expect(page.getByRole('region', { name: 'EAN-13 contents' })).toHaveText('4006381333931', { timeout: 30_000 });
    await drop(page, F('d-code128.png'));
    await expect(page.getByRole('region', { name: 'Code 128 contents' })).toHaveText('FNROW-128');
    clean(w);
  });

  test('corrupt, blank and wrong files', async ({ page }) => {
    const w = await start(page, 'qr-code-reader');
    await drop(page, F('d-corrupt.png'));
    await expect(toolError(page)).toHaveText('d-corrupt.png could not be opened as an image. Choose a PNG, JPEG, WebP or GIF file.');
    await drop(page, F('d-blank.png'));
    await expect(toolError(page)).toHaveText('No QR code or barcode found in d-blank.png. Try a sharper, closer image with the whole code in view.', { timeout: 30_000 });
    await drop(page, F('hello.txt'));
    await expect(toolError(page)).toHaveText('hello.txt is not an image. Choose a PNG, JPEG, WebP or GIF picture of the code.');
    clean(w);
  });

  test('camera without permission says so', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Camera prompts behave differently per engine');
    const w = await start(page, 'qr-code-reader');
    await page.getByRole('button', { name: 'Use camera' }).click();
    await expect(toolError(page)).toContainText(/camera/i);
    clean(w);
  });
});

test.describe('dev: meta-tag-preview', () => {
  test('previews the example and lists missing tags @mobile', async ({ page }) => {
    const w = await start(page, 'meta-tag-preview');
    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(page.locator('[data-tool-root]').getByText('All the main tags are present.')).toBeVisible();
    const x = page.getByRole('region', { name: 'X (large image card) preview' });
    await expect(x).toContainText('Pricing a side project');
    await expect(x).toContainText('Image not loaded: https://www.example.com/img/pricing-cover.png');
    await expect(page.getByRole('region', { name: 'Google search result preview' })).toContainText('example.com › blog › pricing-notes');
    await expect(page.getByRole('region', { name: 'Slack preview' })).toContainText('Example Notes');
    await page.getByLabel('Page HTML or meta tags').fill('<title>Hi</title>');
    await expect(page.locator('[data-tool-root]').getByText('6 missing, 0 to check.')).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: 'og:image' }).first()).toContainText('Missing');
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('local image is shown and pasted markup is never run', async ({ page }) => {
    const w = await start(page, 'meta-tag-preview');
    await page.getByLabel('Page HTML or meta tags').fill('<title>x</title><meta property="og:title" content="<img src=x onerror=alert(1)>"><meta name="twitter:card" content="summary">');
    await expect(page.getByRole('region', { name: 'X (summary card) preview' })).toContainText('<img src=x onerror=alert(1)>');
    expect(await page.locator('img[src="x"]').count()).toBe(0);
    await drop(page, F('d-qr.png'));
    await expect(page.getByRole('img', { name: 'X preview image' })).toHaveAttribute('src', /^blob:/);
    clean(w);
  });

  test('a bare address or plain text is explained', async ({ page }) => {
    const w = await start(page, 'meta-tag-preview');
    await page.getByLabel('Page HTML or meta tags').fill('https://example.com/page');
    await expect(toolError(page)).toContainText('That looks like a web address. HelpyTools never fetches pages');
    await page.getByLabel('Page HTML or meta tags').fill('hello world');
    await expect(toolError(page)).toHaveText('No HTML tags found. Paste the page’s <head> HTML or a list of <meta> tags.');
    clean(w);
  });
});
