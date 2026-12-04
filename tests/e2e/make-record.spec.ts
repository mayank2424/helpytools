import { test, expect, type Page } from '@playwright/test';
import { openTool, drop, fixture, downloadResult, readDownload, watchErrors, toolError, expectNoA11yViolations, expectNoHorizontalScroll, watchExternal } from './helpers';
import { parseGif } from '../../src/tools/gif-to-video/logic';
import { inspectAnimatedWebp } from '../../src/tools/video-to-gif/logic';
import { Input, BufferSource, ALL_FORMATS } from 'mediabunny';

const img = (n: string) => fixture(`image/${n}`);
const vid = (n: string) => fixture(`video/${n}`);
const own = (n: string) => fixture(`make-record/${n}`);

function guard(page: Page) {
  const errors = watchErrors(page);
  const external = watchExternal(page);
  return () => { expect(errors).toEqual([]); expect(external).toEqual([]); };
}

/** Duration and frame size of a video, read back with mediabunny. */
async function probeVideo(buf: Buffer): Promise<{ duration: number; w: number; h: number }> {
  const input = new Input({ source: new BufferSource(new Uint8Array(buf)), formats: ALL_FORMATS });
  const v = await input.getPrimaryVideoTrack();
  return { duration: await input.computeDuration(), w: v ? await v.getDisplayWidth() : 0, h: v ? await v.getDisplayHeight() : 0 };
}

/** RGBA of a pixel in image bytes, decoded in the page. */
async function pixelAt(page: Page, buf: Buffer, x: number, y: number): Promise<number[]> {
  return page.evaluate(async ({ b64, x, y }) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bmp = await createImageBitmap(new Blob([bytes]));
    const c = new OffscreenCanvas(bmp.width, bmp.height);
    const g = c.getContext('2d')!;
    g.drawImage(bmp, 0, 0);
    return Array.from(g.getImageData(Math.round(x * bmp.width), Math.round(y * bmp.height), 1, 1).data);
  }, { b64: buf.toString('base64'), x, y });
}
const close = (a: number[], b: number[], tol = 40) => a.slice(0, 3).every((v, i) => Math.abs(v - b[i]) <= tol);

/** Decode image bytes in the page and return its size. */
async function decodeSize(page: Page, buf: Buffer, type = ''): Promise<{ w: number; h: number }> {
  return page.evaluate(async ({ b64, type }) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bmp = await createImageBitmap(new Blob([bytes], type ? { type } : {}));
    return { w: bmp.width, h: bmp.height };
  }, { b64: buf.toString('base64'), type });
}

test.describe('gif-maker', () => {
  test('makes a 4 frame GIF in the chosen order @mobile', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'gif-maker');
    await drop(page, [img('square-1.png'), img('square-2.png'), img('square-3.png'), img('square-4.png')]);
    await expect(page.locator('.mr-card')).toHaveCount(4);
    await page.getByRole('button', { name: 'Move square-1.png later' }).click();
    await expect(page.locator('.mr-card').first()).toContainText('square-2.png');
    await page.getByRole('button', { name: '320', exact: true }).click();
    await page.getByLabel('Frame delay (ms)').fill('250');
    await expect(page.locator('[data-gif-info]')).toContainText('4 frames at 320x320');
    await page.getByRole('button', { name: 'Make GIF' }).click();
    const buf = await readDownload(await downloadResult(page));
    const gif = parseGif(new Uint8Array(buf));
    expect(gif.frames.length).toBe(4);
    expect([gif.width, gif.height]).toEqual([320, 320]);
    expect(gif.frames[0].delayCs).toBe(25);
    expect(gif.loopCount).toBe(0);
    await expectNoHorizontalScroll(page);
    done();
  });

  test('makes an animated WebP where the browser can', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'gif-maker');
    await drop(page, [img('photo.png'), img('photo2.png'), img('tiny.png')]);
    await expect(page.locator('.mr-card')).toHaveCount(3);
    const webp = page.getByRole('button', { name: 'Animated WebP' });
    if (!(await webp.count())) { done(); return; }
    await webp.click();
    await page.getByRole('button', { name: 'Once' }).click();
    await page.getByRole('button', { name: 'Make WebP' }).click();
    const buf = await readDownload(await downloadResult(page));
    const info = inspectAnimatedWebp(new Uint8Array(buf));
    expect(info).toMatchObject({ width: 480, height: 360, frames: 3, loop: 1, durationMs: 1500 });
    done();
  });

  test('rejects a corrupt image', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'gif-maker');
    await drop(page, [img('corrupt.png'), img('square-1.png')]);
    await expect(toolError(page)).toContainText('corrupt.png');
    await expect(page.locator('.mr-card')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Make GIF' })).toBeDisabled();
    done();
  });
});

test.describe('collage-maker', () => {
  test('2x2 collage, swap, story size as PNG @mobile', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'collage-maker');
    await drop(page, [img('square-1.png'), img('square-2.png'), img('square-3.png'), img('square-4.png')]);
    await expect(page.locator('[data-collage-info]')).toContainText('4 of 9 photos, Grid 2x2, 1080x1080');
    await page.getByRole('button', { name: 'Make collage' }).click();
    const first = await readDownload(await downloadResult(page));
    expect(await decodeSize(page, first)).toEqual({ w: 1080, h: 1080 });
    // Swap photo 1 with photo 2, then export a 9:16 PNG.
    await page.getByLabel('Swap with').selectOption({ label: '2: square-2.png' });
    await page.getByRole('button', { name: 'Swap', exact: true }).click();
    await expect(page.getByLabel('Selected photo', { exact: true })).toHaveValue('1');
    await page.getByLabel('Output size').selectOption('story');
    await page.getByRole('button', { name: 'PNG', exact: true }).click();
    await page.getByRole('button', { name: 'Make collage' }).click();
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toBe('collage-1080x1920.png');
    const png = await readDownload(dl);
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect(await decodeSize(page, png)).toEqual({ w: 1080, h: 1920 });
    const sq2 = await pixelAt(page, (await import('node:fs')).readFileSync(img('square-2.png')), 0.5, 0.5);
    const sq1 = await pixelAt(page, (await import('node:fs')).readFileSync(img('square-1.png')), 0.5, 0.5);
    const cell0 = await pixelAt(page, png, 0.25, 0.25);
    expect(close(cell0, sq2), `cell 1 ${cell0} should show square-2 ${sq2}`).toBe(true);
    expect(close(await pixelAt(page, png, 0.75, 0.25), sq1)).toBe(true);
    await expectNoHorizontalScroll(page);
    done();
  });

  test('drag on the preview swaps photos', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'collage-maker');
    await drop(page, [img('square-1.png'), img('square-2.png')]);
    const c = page.locator('.cm-stage canvas');
    await expect(c).toBeVisible();
    await c.scrollIntoViewIfNeeded();
    const b = (await c.boundingBox())!;
    await page.mouse.move(b.x + b.width * 0.25, b.y + b.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width * 0.5, b.y + b.height * 0.5, { steps: 4 });
    await page.mouse.move(b.x + b.width * 0.75, b.y + b.height * 0.5, { steps: 4 });
    await page.mouse.up();
    await expect(page.getByLabel('Selected photo', { exact: true }).locator('option').first()).toHaveText('1: square-2.png');
    done();
  });

  test('rejects a corrupt photo', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'collage-maker');
    await drop(page, [img('corrupt.jpg'), img('square-1.png')]);
    await expect(toolError(page)).toContainText('corrupt.jpg');
    await expect(page.getByRole('button', { name: 'Make collage' })).toBeDisabled();
    done();
  });
});

test.describe('compare-images', () => {
  async function load(page: Page, a: string, b: string) {
    await page.locator('[data-tool-root] input[type=file]').nth(0).setInputFiles(a);
    await page.locator('[data-tool-root] input[type=file]').nth(1).setInputFiles(b);
  }

  test('identical images are 0% changed @mobile', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'compare-images');
    await load(page, img('photo.png'), img('photo.png'));
    await expect(page.locator('[data-diff-pct]')).toContainText('0%');
    await expect(page.locator('[data-align]')).toContainText('pixel for pixel');
    await expect(page.getByLabel('Slide to compare a and b')).toBeVisible();
    await expectNoHorizontalScroll(page);
    done();
  });

  test('different images: percentage, difference view and download', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'compare-images');
    await load(page, img('photo.png'), img('photo2.png'));
    const pct = page.locator('[data-diff-pct] b');
    await expect(pct).toHaveText(/^\d+(\.\d+)?%$/);
    expect(parseFloat((await pct.textContent())!)).toBeGreaterThan(1);
    await page.getByRole('button', { name: 'Difference', exact: true }).click();
    await expect(page.locator('[data-diff-img]')).toBeVisible();
    const buf = await readDownload(await downloadResult(page));
    expect(await decodeSize(page, buf)).toEqual({ w: 640, h: 480 });
    done();
  });

  test('says how different sizes were aligned', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'compare-images');
    await load(page, img('photo.png'), img('tiny.png'));
    await expect(page.locator('[data-align]')).toContainText('same shape');
    await load(page, img('photo.png'), img('text.png'));
    await expect(page.locator('[data-align]')).toContainText('different shape');
    await expect(page.locator('[data-diff-pct]')).toBeVisible();
    done();
  });

  test('rejects a corrupt image', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'compare-images');
    await page.locator('[data-tool-root] input[type=file]').nth(0).setInputFiles(img('corrupt.png'));
    await expect(toolError(page)).toContainText('corrupt.png');
    done();
  });
});

test.describe('sprite-sheet', () => {
  test('makes a grid sheet with CSS and JSON @mobile', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'sprite-sheet');
    await drop(page, [img('square-1.png'), img('square-2.png'), img('square-3.png'), img('square-4.png')]);
    await expect(page.locator('[data-sheet-info]')).toContainText('4 frames, sheet 134x134');
    await page.getByRole('button', { name: 'Make sprite sheet' }).click();
    const result = page.locator('[data-tool-result]');
    await expect(result).toBeVisible();
    const [png] = await Promise.all([page.waitForEvent('download'), result.getByRole('button', { name: 'Download spritesheet.png' }).click()]);
    expect(await decodeSize(page, await readDownload(png))).toEqual({ w: 134, h: 134 });
    const [css] = await Promise.all([page.waitForEvent('download'), result.getByRole('button', { name: 'Download spritesheet.css' }).click()]);
    expect((await readDownload(css)).toString()).toContain('.sprite-square-4 { width: 64px; height: 64px; background-position: -68px -68px; }');
    const [json] = await Promise.all([page.waitForEvent('download'), result.getByRole('button', { name: 'Download spritesheet.json' }).click()]);
    const map = JSON.parse((await readDownload(json)).toString());
    expect(map.meta.size).toEqual({ w: 134, h: 134 });
    expect(map.frames['square-2.png'].frame).toEqual({ x: 68, y: 2, w: 64, h: 64 });
    await expectNoHorizontalScroll(page);
    done();
  });

  test('packs mixed sizes without overlap', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'sprite-sheet');
    await drop(page, [img('tiny.png'), img('square-1.png'), img('transparent.png')]);
    await page.getByRole('button', { name: 'Packed' }).click();
    await page.getByLabel('Padding (px)').fill('0');
    await expect(page.locator('[data-sheet-info]')).toContainText('3 frames');
    await page.getByRole('button', { name: 'Make sprite sheet' }).click();
    const result = page.locator('[data-tool-result]');
    const [json] = await Promise.all([page.waitForEvent('download'), result.getByRole('button', { name: 'Download spritesheet.json' }).click()]);
    const map = JSON.parse((await readDownload(json)).toString());
    const fr = Object.values(map.frames).map((f) => (f as { frame: { x: number; y: number; w: number; h: number } }).frame);
    for (const a of fr) for (const b of fr) if (a !== b) expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).toBe(false);
    for (const f of fr) { expect(f.x + f.w).toBeLessThanOrEqual(map.meta.size.w); expect(f.y + f.h).toBeLessThanOrEqual(map.meta.size.h); }
    done();
  });

  test('splits a 4x2 sheet into 8 frames', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'sprite-sheet');
    await page.getByRole('button', { name: 'Split a sheet' }).click();
    await page.locator('[data-tool-root] input[type=file]').nth(1).setInputFiles(own('sheet-4x2.png'));
    await page.getByLabel('Rows').fill('2');
    await expect(page.locator('[data-split-info]')).toContainText('8 frames of 64x64');
    await page.getByRole('button', { name: 'Split into frames' }).click();
    const result = page.locator('[data-tool-result]');
    await expect(result).toContainText('8 frames of 64x64 pixels');
    const [f] = await Promise.all([page.waitForEvent('download'), result.getByRole('button', { name: 'Download sheet-4x2-08.png' }).click()]);
    expect(await decodeSize(page, await readDownload(f))).toEqual({ w: 64, h: 64 });
    done();
  });

  test('rejects a corrupt sheet', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'sprite-sheet');
    await page.getByRole('button', { name: 'Split a sheet' }).click();
    await page.locator('[data-tool-root] input[type=file]').nth(1).setInputFiles(img('corrupt.png'));
    await expect(toolError(page)).toContainText('corrupt.png');
    done();
  });
});

test.describe('merge-videos', () => {
  test('joins clips of different sizes in the chosen order @mobile', async ({ page }) => {
    test.setTimeout(120_000);
    const done = guard(page);
    await openTool(page, 'merge-videos');
    await drop(page, [vid('sample.mp4'), vid('clip-640.mp4')]);
    await expect(page.locator('.mv-item')).toHaveCount(2);
    await expect(page.locator('[data-fit-note]')).toContainText('into 640x360');
    await expect(page.locator('[data-fit-note]')).toContainText('scaled to fit whole');
    await page.getByRole('button', { name: 'Move clip-640.mp4 up' }).click();
    await expect(page.locator('.mv-item').first()).toContainText('clip-640.mp4');
    await page.getByRole('button', { name: 'Merge videos' }).click();
    const dl = await downloadResult(page);
    const v = await probeVideo(await readDownload(dl));
    expect(v.duration).toBeGreaterThan(4.7);
    expect(v.duration).toBeLessThan(5.4);
    expect([v.w, v.h]).toEqual([640, 360]);
    await expectNoHorizontalScroll(page);
    done();
  });

  test('joins identical clips without re-encoding', async ({ page }) => {
    test.setTimeout(120_000);
    const done = guard(page);
    await openTool(page, 'merge-videos');
    await drop(page, [vid('sample.mp4'), vid('sample.mp4')]);
    await expect(page.locator('.mv-item')).toHaveCount(2);
    await page.getByRole('button', { name: 'Merge videos' }).click();
    await expect(page.locator('[data-tool-result]')).toContainText('Joined without re-encoding', { timeout: 45_000 });
    const v = await probeVideo(await readDownload(await downloadResult(page)));
    expect(v.duration).toBeGreaterThan(5.7);
    expect(v.duration).toBeLessThan(6.3);
    expect([v.w, v.h]).toEqual([320, 180]);
    done();
  });

  test('rejects a corrupt clip', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'merge-videos');
    await drop(page, [vid('corrupt.mp4'), vid('sample.mp4')]);
    await expect(toolError(page)).toContainText('corrupt.mp4');
    await expect(page.locator('.mv-item')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Merge videos' })).toBeDisabled();
    done();
  });
});

test.describe('recorders without capture support', () => {
  test('screen recorder explains when the browser cannot capture @mobile', async ({ page }) => {
    const done = guard(page);
    await page.addInitScript(() => { if (navigator.mediaDevices) Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', { value: undefined, configurable: true }); });
    await openTool(page, 'screen-recorder');
    await expect(page.locator('[data-no-capture]')).toContainText('most phones and tablets');
    await expect(page.locator('[data-rec-start]')).toBeDisabled();
    await expectNoHorizontalScroll(page);
    done();
  });

  test('webcam recorder explains when the browser has no camera API', async ({ page }) => {
    const done = guard(page);
    await page.addInitScript(() => { if (navigator.mediaDevices) Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: undefined, configurable: true }); });
    await openTool(page, 'webcam-recorder');
    await expect(page.locator('[data-no-capture]')).toContainText("doesn't let web pages use the camera");
    done();
  });
});

test.describe('make-record pages', () => {
  for (const slug of ['collage-maker', 'compare-images', 'gif-maker', 'sprite-sheet', 'screen-recorder', 'webcam-recorder', 'merge-videos']) {
    test(`${slug} passes axe and has no console errors`, async ({ page }) => {
      const done = guard(page);
      await openTool(page, slug);
      await expectNoA11yViolations(page);
      done();
    });
  }

  test('loaded pages pass axe', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'collage-maker');
    await drop(page, [img('square-1.png'), img('square-2.png'), img('square-3.png')]);
    await expect(page.locator('.cm-stage canvas')).toBeVisible();
    await expectNoA11yViolations(page);
    await openTool(page, 'gif-maker');
    await drop(page, [img('square-1.png'), img('square-2.png')]);
    await expect(page.locator('.mr-card')).toHaveCount(2);
    await expectNoA11yViolations(page);
    await openTool(page, 'compare-images');
    await page.locator('[data-tool-root] input[type=file]').nth(0).setInputFiles(img('photo.png'));
    await page.locator('[data-tool-root] input[type=file]').nth(1).setInputFiles(img('photo2.png'));
    await expect(page.locator('[data-diff-pct]')).toBeVisible();
    await expectNoA11yViolations(page);
    done();
  });
});
