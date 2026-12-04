import { test, expect, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { readFileSync } from 'node:fs';
import { openTool, drop, fixture, downloadResult, readDownload, watchErrors, watchExternal, expectNoHorizontalScroll } from './helpers';

/** Preset pages of the misc batch: each opens its base tool with starting settings. */

function guard(page: Page) {
  const errors = watchErrors(page);
  const external = watchExternal(page);
  return () => { expect(errors).toEqual([]); expect(external).toEqual([]); };
}
const pressed = (page: Page, group: string) => page.getByRole('group', { name: group }).locator('button[aria-pressed="true"]');

test.describe('presets: unit-converter', () => {
  const UNITS: [string, string][] = [
    ['length-converter', 'Length'], ['weight-converter', 'Weight'], ['temperature-converter', 'Temperature'], ['speed-converter', 'Speed'],
    ['area-converter', 'Area'], ['volume-converter', 'Volume'], ['data-size-converter', 'Data size'], ['pressure-converter', 'Pressure'],
    ['energy-converter', 'Energy'], ['cooking-converter', 'Cooking'],
  ];
  test('each page opens on its quantity', async ({ page }) => {
    const done = guard(page);
    for (const [slug, label] of UNITS) {
      await openTool(page, slug);
      await expect(page.getByText(/It runs on/).first()).toBeVisible();
      await expect(pressed(page, 'What to convert')).toHaveText(label);
    }
    done();
  });
  test('temperature converter converts 100 C to 212 F @mobile', async ({ page }) => {
    const done = guard(page);
    // A different quantity saved by the plain tool must not win over the preset.
    await page.addInitScript(() => localStorage.setItem('helpytools:everyday:unit-converter', JSON.stringify({ cat: 'length', from: 'km', to: 'mi', value: '3' })));
    await openTool(page, 'temperature-converter');
    await expect(page.locator('[data-uc-from]')).toHaveValue('C');
    await expect(page.locator('[data-uc-to]')).toHaveValue('F');
    await page.locator('[data-uc-value]').fill('100');
    await expect(page.locator('[data-uc-result]')).toHaveText('212');
    await expectNoHorizontalScroll(page);
    done();
  });
});

test.describe('presets: pdf-to-jpg', () => {
  test('pdf-to-png starts on PNG and writes real PNGs', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'pdf-to-png');
    await drop(page, fixture('pdf/multi.pdf'));
    await expect(pressed(page, 'Image format')).toHaveText('PNG');
    await expect(page.getByLabel('JPG quality')).toBeHidden();
    await page.getByLabel('Pages to convert').fill('1');
    await page.getByLabel('Resolution').selectOption('72');
    await page.getByRole('button', { name: 'Convert to PNG' }).click();
    const png = await readDownload(await downloadResult(page));
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect(png.readUInt32BE(16)).toBe(612);
    done();
  });
});

test.describe('presets: pdf-header-footer', () => {
  test('add-date-to-pdf has only the date box filled and stamps the PDF', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'add-date-to-pdf');
    await expect(page.getByLabel('Header right')).toHaveValue('Date: {date}');
    for (const l of ['Header left', 'Header centre', 'Footer left', 'Footer centre', 'Footer right']) await expect(page.getByLabel(l)).toHaveValue('');
    await drop(page, fixture('pdf/multi.pdf'));
    await page.getByRole('button', { name: 'Add header and footer' }).click();
    const out = await readDownload(await downloadResult(page));
    const src = await PDFDocument.load(readFileSync(fixture('pdf/multi.pdf')));
    const doc = await PDFDocument.load(out);
    expect(doc.getPageCount()).toBe(src.getPageCount());
    expect(out.length).toBeGreaterThan(readFileSync(fixture('pdf/multi.pdf')).length);
    done();
  });
});

test.describe('presets: password-generator', () => {
  const PW: [string, string, RegExp][] = [
    ['pin-generator', '6', /^[0-9]{6}$/],
    ['wifi-password-generator', '20', /^[A-HJ-NP-Za-km-np-z2-9]{20}$/],
    ['random-hex-string', '32', /^[0-9a-f]{32}$/],
  ];
  test('each page starts with its length and character set', async ({ page }) => {
    const done = guard(page);
    for (const [slug, len, re] of PW) {
      await openTool(page, slug);
      await expect(page.getByLabel('Length in characters')).toHaveValue(len);
      await expect(page.getByLabel('Generated password')).toHaveText(re);
    }
    done();
  });
  test('random hex strings stay hex when regenerated in bulk', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'random-hex-string');
    await expect(page.locator('[data-pw-hex]')).toBeVisible();
    await page.getByLabel('Length in characters').fill('64');
    await page.getByLabel('How many').selectOption('10');
    await page.getByRole('button', { name: 'Generate new' }).click();
    const all = (await page.getByLabel('All generated').inputValue()).split('\n');
    expect(all).toHaveLength(10);
    for (const s of all) expect(s).toMatch(/^[0-9a-f]{64}$/);
    await expect(page.locator('.pw-strength')).toContainText('about 256 bits');
    done();
  });
});

test.describe('presets: age-calculator', () => {
  test('age-in-days leads with days', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'age-in-days');
    await page.locator('[data-age-birth]').fill('2000-01-01');
    await page.locator('[data-age-on]').fill('2001-01-01');
    await expect(page.locator('[data-age-years]')).toHaveText('366');
    await expect(page.locator('[data-age-stat="years"]')).toHaveText('1');
    done();
  });
});

test.describe('presets: plist-viewer', () => {
  test('plist-to-json opens on JSON and converts an XML plist', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'plist-to-json');
    await drop(page, fixture('mac/sample-xml.plist'));
    await expect(pressed(page, 'View')).toHaveText('JSON');
    const out = page.getByLabel('Converted output');
    await expect(out).toBeVisible();
    expect(typeof JSON.parse(await out.inputValue())).toBe('object');
    done();
  });
});

test.describe('presets: number-base-converter', () => {
  const NB: [string, string, string, string][] = [
    ['binary-to-decimal', '2', 'Decimal (base 10)', '42'],
    ['decimal-to-binary', '10', 'Binary (base 2)', '101010'],
    ['hex-to-decimal', '16', 'Decimal (base 10)', '255'],
    ['decimal-to-hex', '10', 'Hexadecimal (base 16)', 'FF'],
  ];
  test('each page starts on its base with a worked example', async ({ page }) => {
    const done = guard(page);
    for (const [slug, base, label, value] of NB) {
      await openTool(page, slug);
      await expect(page.getByLabel('Written in')).toHaveValue(base);
      await expect(page.getByLabel(label)).toHaveText(value);
    }
    done();
  });
  test('binary-to-decimal converts a typed number', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'binary-to-decimal');
    await page.getByLabel('Number').fill('11111111');
    await expect(page.getByLabel('Decimal (base 10)')).toHaveText('255');
    done();
  });
});

test.describe('presets: qr-code-generator', () => {
  test('url and text pages start on their content type', async ({ page }) => {
    const done = guard(page);
    for (const [slug, kind, label] of [['url-to-qr-code', 'URL', 'Web address'], ['text-to-qr-code', 'Text', 'Text']]) {
      await openTool(page, slug);
      await expect(pressed(page, 'Content type')).toHaveText(kind);
      await expect(page.locator('label[for^="qg-text"]')).toHaveText(label);
    }
    done();
  });
  test('text-to-qr-code makes a PNG from plain text', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'text-to-qr-code');
    await page.getByLabel('Text', { exact: true }).fill('hello fnrow, not a link');
    await expect(page.getByAltText(/QR code for hello fnrow/)).toBeVisible();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PNG' }).click()]);
    expect((await readDownload(dl)).subarray(1, 4).toString()).toBe('PNG');
    done();
  });
});
