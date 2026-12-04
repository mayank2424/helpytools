import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openTool, drop, fixture, downloadResult, readDownload, watchErrors, toolError, expectNoA11yViolations, expectNoHorizontalScroll, watchExternal } from './helpers';

const fx = (n: string) => fixture(`image-edit/${n}`);
const photo = fixture('image/photo.png');

interface Decoded { w: number; h: number; px: (x: number, y: number) => number[] }

/** Decode image bytes in the page; return the size and the RGBA pixels at the asked points. */
async function decode(page: Page, buf: Buffer, points: [number, number][] = []): Promise<{ w: number; h: number; at: number[][] }> {
  return page.evaluate(async ({ b64, points }) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bmp = await createImageBitmap(new Blob([bytes]));
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
    const g = c.getContext('2d')!; g.drawImage(bmp, 0, 0);
    const at = points.map(([x, y]) => Array.from(g.getImageData(x, y, 1, 1).data));
    return { w: bmp.width, h: bmp.height, at };
  }, { b64: buf.toString('base64'), points });
}

/** Mean absolute difference of RGB over a rectangle of two images (same size). */
async function regionDiff(page: Page, a: Buffer, b: Buffer, r: { x: number; y: number; w: number; h: number }): Promise<number> {
  return page.evaluate(async ({ a64, b64, r }) => {
    const read = async (s: string) => {
      const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))]));
      const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
      const g = c.getContext('2d')!; g.drawImage(bmp, 0, 0);
      return g.getImageData(r.x, r.y, r.w, r.h).data;
    };
    const [x, y] = [await read(a64), await read(b64)];
    let sum = 0;
    for (let i = 0; i < x.length; i += 4) sum += Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]);
    return sum / (x.length / 4) / 3;
  }, { a64: a.toString('base64'), b64: b.toString('base64'), r });
}

const near = (got: number[], want: number[], tol = 12) => want.every((v, i) => Math.abs(got[i] - v) <= tol);

async function editorReady(page: Page, file: string) {
  await openTool(page, 'image-editor');
  await drop(page, file);
  await expect(page.getByRole('tab', { name: 'Crop' })).toBeVisible();
  await expect(page.locator('.ie-canvas')).toBeVisible();
}
const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true }).click();
const saveAs = (page: Page, f: 'JPG' | 'PNG' | 'WebP') => page.getByRole('group', { name: 'Format' }).getByRole('button', { name: f, exact: true }).click();
async function exportFile(page: Page): Promise<Buffer> {
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  return readDownload(await downloadResult(page));
}

test.describe('image-editor', () => {
  test('rotates, flips and exports full size PNG with known pixels @mobile', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await editorReady(page, fx('quad.png'));
    await expectNoHorizontalScroll(page);
    await tab(page, 'Rotate');
    await page.getByRole('button', { name: 'Rotate right' }).click();
    await page.getByRole('button', { name: 'Flip horizontal' }).click();
    await saveAs(page, 'PNG');
    const out = await exportFile(page);
    // Turned right: top left shows the old bottom left (green). Then mirrored: top left shows the old top left (red).
    const d = await decode(page, out, [[10, 10], [290, 10], [10, 390], [290, 390]]);
    expect([d.w, d.h]).toEqual([300, 400]);
    expect(near(d.at[0], [255, 0, 0, 255])).toBe(true);
    expect(near(d.at[1], [0, 160, 0, 255])).toBe(true);
    expect(near(d.at[2], [0, 0, 255, 255])).toBe(true);
    expect(near(d.at[3], [255, 255, 255, 255])).toBe(true);
    await expect(page.locator('.statement')).toContainText('turned 90°');
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });

  test('grayscale filter, square crop, resize, then undo with the keyboard', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await editorReady(page, fx('quad.png'));
    await tab(page, 'Filters');
    await page.getByRole('button', { name: 'Grayscale' }).click();
    await tab(page, 'Crop');
    await page.getByLabel('Aspect ratio').selectOption('1:1');
    await tab(page, 'Resize');
    await page.getByRole('button', { name: '50%' }).click();
    await saveAs(page, 'PNG');
    let d = await decode(page, await exportFile(page), [[20, 20]]);
    expect([d.w, d.h]).toEqual([150, 150]);
    expect(d.at[0][0]).toBe(d.at[0][1]);
    expect(d.at[0][1]).toBe(d.at[0][2]);
    // Undo the resize and the crop with Ctrl+Z; the filter stays.
    await page.locator('body').click({ position: { x: 2, y: 2 } });
    await page.keyboard.press('Control+z');
    await page.keyboard.press('Control+z');
    d = await decode(page, await exportFile(page), [[20, 20]]);
    expect([d.w, d.h]).toEqual([400, 300]);
    expect(d.at[0][0]).toBe(d.at[0][2]);
    await page.keyboard.press('Control+Shift+z');
    d = await decode(page, await exportFile(page));
    expect([d.w, d.h]).toEqual([300, 300]);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });

  test('blurs a dragged region and adds text; JPG keeps the original size', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await editorReady(page, photo);
    await tab(page, 'Blur');
    const c = page.locator('.ie-canvas');
    const b = (await c.boundingBox())!;
    // Drag over the left quarter, top half (image 640 x 480, so pixels 0..160 x 0..240).
    await page.mouse.move(b.x + 2, b.y + 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width * 0.12, b.y + b.height * 0.25, { steps: 4 });
    await page.mouse.move(b.x + b.width * 0.25, b.y + b.height * 0.5, { steps: 4 });
    await page.mouse.up();
    await expect(page.getByRole('button', { name: 'Area 1' })).toBeVisible();
    await saveAs(page, 'PNG');
    const out = await exportFile(page);
    const src = readFileSync(photo);
    expect(await regionDiff(page, src, out, { x: 10, y: 10, w: 130, h: 210 })).toBeGreaterThan(8);
    expect(await regionDiff(page, src, out, { x: 400, y: 300, w: 200, h: 150 })).toBeLessThan(1);
    // Text, then a JPG at full size.
    await tab(page, 'Text');
    await page.getByRole('button', { name: 'Add text' }).click();
    await page.getByRole('textbox', { name: 'Text', exact: true }).fill('Hello fnrow');
    await saveAs(page, 'JPG');
    const jpg = await exportFile(page);
    expect(jpg.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
    const d = await decode(page, jpg);
    expect([d.w, d.h]).toEqual([640, 480]);
    expect(await regionDiff(page, out, jpg, { x: 220, y: 200, w: 200, h: 80 })).toBeGreaterThan(5);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });

  test('draws an arrow and exports WebP; keyboard moves the crop box', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await editorReady(page, fx('quad.png'));
    // Crop: focus the picture and nudge the box with Alt+arrows (shrink) then arrows (move).
    const stage = page.locator('.ie-stage');
    await stage.focus();
    for (let i = 0; i < 5; i++) await page.keyboard.press('Alt+Shift+ArrowUp');
    await expect(page.locator('.ie-out').first()).not.toContainText('Crop: 400 × 300');
    await tab(page, 'Draw');
    await page.getByRole('button', { name: 'Arrow' }).click();
    const b = (await page.locator('.ie-canvas').boundingBox())!;
    await page.mouse.move(b.x + b.width * 0.6, b.y + b.height * 0.7);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width * 0.8, b.y + b.height * 0.8, { steps: 5 });
    await page.mouse.up();
    await saveAs(page, 'WebP');
    const out = await exportFile(page);
    expect(out.subarray(8, 12).toString('ascii')).toBe('WEBP');
    const d = await decode(page, out);
    expect(d.w).toBe(400);
    expect(d.h).toBeLessThan(300);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });

  test('a damaged file shows a plain error', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'image-editor');
    await drop(page, fx('corrupt.png'));
    await expect(toolError(page)).toContainText('corrupt.png');
    await expect(page.locator('.ie-canvas')).toBeHidden();
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
});

test.describe('add-text-to-image', () => {
  test('adds a corner credit to two images at full size @mobile', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'add-text-to-image');
    await drop(page, [fx('quad.png'), photo]);
    await page.getByRole('textbox', { name: 'Text' }).fill('fnrow test');
    await page.getByRole('button', { name: 'Bottom right' }).click();
    await expect(page.locator('.at-stage canvas')).toBeVisible();
    await expectNoHorizontalScroll(page);
    await page.getByRole('button', { name: 'Add text', exact: true }).click();
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toMatch(/\.zip$/);
    // Check one file by itself: the white bottom right quarter of quad.png now has text pixels; the top left is untouched.
    const one = page.locator('[data-tool-result]').getByRole('button', { name: /Download quad-text\.png/ });
    const [d1] = await Promise.all([page.waitForEvent('download'), one.click()]);
    const out = await readDownload(d1);
    const d = await decode(page, out, [[20, 20]]);
    expect([d.w, d.h]).toEqual([400, 300]);
    expect(near(d.at[0], [255, 0, 0, 255], 2)).toBe(true);
    expect(await regionDiff(page, readFileSync(fx('quad.png')), out, { x: 280, y: 255, w: 110, h: 35 })).toBeGreaterThan(3);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });

  test('tiled watermark covers the picture; a damaged file is named', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'add-text-to-image');
    await drop(page, fx('quad.png'));
    await page.getByRole('button', { name: 'Tiled watermark' }).click();
    await page.getByRole('group', { name: 'Text style' }).getByRole('button', { name: 'Plain' }).click();
    await page.getByRole('button', { name: 'Add text', exact: true }).click();
    const out = await readDownload(await downloadResult(page));
    const src = readFileSync(fx('quad.png'));
    for (const r of [{ x: 0, y: 0, w: 200, h: 150 }, { x: 0, y: 150, w: 200, h: 150 }]) expect(await regionDiff(page, src, out, r)).toBeGreaterThan(2);
    await page.locator('.im-item__rm').first().click();
    await drop(page, fx('corrupt.png'));
    await expect(toolError(page)).toContainText('corrupt.png');
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
});

test.describe('blur-image', () => {
  test('pixelates a dragged region; outside stays the same @mobile', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'blur-image');
    await drop(page, photo);
    const c = page.locator('.bl-frame canvas');
    await expect(c).toBeVisible();
    await expectNoHorizontalScroll(page);
    await page.getByRole('button', { name: 'Pixelate' }).click();
    await c.scrollIntoViewIfNeeded();
    const b = (await c.boundingBox())!;
    await page.mouse.move(b.x + b.width * 0.5, b.y + b.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width * 0.75, b.y + b.height * 0.75, { steps: 3 });
    await page.mouse.move(b.x + b.width * 0.98, b.y + b.height * 0.98, { steps: 3 });
    await page.mouse.up();
    await expect(page.getByRole('button', { name: 'Area 1' })).toBeVisible();
    await page.getByLabel('Output format').selectOption('png');
    await page.getByRole('button', { name: 'Save images' }).click();
    const out = await readDownload(await downloadResult(page));
    const src = readFileSync(photo);
    const d = await decode(page, out);
    expect([d.w, d.h]).toEqual([640, 480]);
    expect(await regionDiff(page, src, out, { x: 340, y: 260, w: 280, h: 200 })).toBeGreaterThan(8);
    expect(await regionDiff(page, src, out, { x: 0, y: 0, w: 300, h: 220 })).toBeLessThan(1);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });

  test('keyboard adds an area and blurs; a damaged file is named', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'blur-image');
    await drop(page, fx('quad.png'));
    await expect(page.locator('.bl-frame canvas')).toBeVisible();
    await page.getByRole('button', { name: 'Add area' }).click();
    for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowLeft');
    await page.getByRole('button', { name: 'Save images' }).click();
    const out = await readDownload(await downloadResult(page));
    // The centre, where four colours meet, is smoothed into a mix.
    const d = await decode(page, out, [[190, 150]]);
    expect(near(d.at[0], [255, 0, 0, 255], 30) || near(d.at[0], [0, 0, 255, 255], 30) || near(d.at[0], [0, 160, 0, 255], 30) || near(d.at[0], [255, 255, 255, 255], 30)).toBe(false);
    await page.locator('.im-item__rm').first().click();
    await drop(page, fx('corrupt.png'));
    await expect(toolError(page)).toContainText('corrupt.png');
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
});

test.describe('screenshot-framer', () => {
  test('frames a screenshot at 1200 x 675 with a gradient @mobile', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'screenshot-framer');
    await drop(page, fx('screen.png'));
    await expect(page.locator('.sf-stage canvas')).toBeVisible();
    await expectNoHorizontalScroll(page);
    await page.getByLabel('Output size').selectOption('x');
    await page.getByRole('button', { name: 'Ink' }).click();
    await page.getByRole('button', { name: 'Export PNG' }).click();
    const out = await readDownload(await downloadResult(page));
    expect(out.subarray(1, 4).toString('ascii')).toBe('PNG');
    const d = await decode(page, out, [[2, 2], [1197, 672], [600, 400]]);
    expect([d.w, d.h]).toEqual([1200, 675]);
    expect(near(d.at[0], [0x4a, 0x46, 0x3d, 255], 6)).toBe(true);
    expect(near(d.at[1], [0x1b, 0x1a, 0x17, 255], 6)).toBe(true);
    expect(near(d.at[2], [251, 249, 244, 255], 6)).toBe(true);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });

  test('transparent background keeps alpha; fit size adds padding and the bar', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'screenshot-framer');
    await drop(page, fx('screen.png'));
    await page.getByRole('button', { name: 'Transparent' }).click();
    await page.getByRole('group', { name: 'Shadow' }).getByRole('button', { name: 'None' }).click();
    await page.getByRole('button', { name: 'Export PNG' }).click();
    const out = await readDownload(await downloadResult(page));
    const d = await decode(page, out, [[1, 1]]);
    // 600 x 360 with a macOS bar of 24 and 8% padding of the shorter side (384), so 31 px each side.
    expect([d.w, d.h]).toEqual([662, 446]);
    expect(d.at[0][3]).toBe(0);
    await page.locator('.im-item__rm').first().click();
    await drop(page, fx('corrupt.png'));
    await expect(toolError(page)).toContainText('corrupt.png');
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
});

for (const slug of ['image-editor', 'add-text-to-image', 'blur-image', 'screenshot-framer']) {
  test(`${slug} passes axe with an image open`, async ({ page }) => {
    await openTool(page, slug);
    await drop(page, fx('quad.png'));
    await page.waitForTimeout(400);
    await expectNoA11yViolations(page);
  });
}
