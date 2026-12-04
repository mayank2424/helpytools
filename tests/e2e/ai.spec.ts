import { test, expect, type Page } from '@playwright/test';
import { openTool, drop, fixture, downloadResult, readDownload, watchErrors, toolError, expectNoA11yViolations, expectNoHorizontalScroll, watchExternal } from './helpers';

// Model tests are long; the shared dev server reloads pages while other tools are being written, so allow a retry.
test.describe.configure({ retries: 2 });

const fx = (name: string) => fixture(`ai/${name}`);
const SLUGS = ['transcribe-audio', 'auto-captions', 'image-to-text', 'remove-background', 'upscale-image'];

/** Press the engine gate's download button and wait for the engine to be ready. */
async function getEngine(page: Page, timeout = 120_000) {
  const gate = page.locator('[data-engine]');
  await gate.getByRole('button', { name: /^Download / }).click();
  await expect(gate).toBeHidden({ timeout });
}

/** All downloads offered in the result panel, by file name. */
async function resultFiles(page: Page): Promise<Record<string, string>> {
  const result = page.locator('[data-tool-result]');
  await expect(result).toBeVisible({ timeout: 120_000 });
  const out: Record<string, string> = {};
  const buttons = result.getByRole('button', { name: /^Download .+\.\w+$/ });
  const n = await buttons.count();
  for (let i = 0; i < n; i++) {
    const [dl] = await Promise.all([page.waitForEvent('download'), buttons.nth(i).click()]);
    out[dl.suggestedFilename()] = (await readDownload(dl)).toString('utf8');
  }
  return out;
}

test.describe('transcribe-audio', () => {
  test('transcribes speech to TXT, SRT and VTT @mobile', async ({ page }) => {
    // WebKit runs Whisper several times slower than Chromium.
    test.setTimeout(720_000);
    const errors = watchErrors(page);
    const external = watchExternal(page);
    await openTool(page, 'transcribe-audio');
    await expect(page.locator('[data-engine]')).toContainText('MB');
    await drop(page, fx('speech.mp3'));
    await expect(page.getByRole('button', { name: 'Transcribe' })).toBeDisabled();
    await getEngine(page, 240_000);
    await page.getByRole('button', { name: 'Transcribe' }).click();
    await expect(page.locator('[data-tool-result]')).toBeVisible({ timeout: 600_000 });
    const transcript = (await page.getByRole('list', { name: 'Transcript' }).innerText()).toLowerCase();
    expect(transcript).toContain('fox');
    expect(transcript).toContain('lazy dog');
    expect(transcript).toMatch(/coffee/);
    const files = await resultFiles(page);
    expect(files['speech.txt'].toLowerCase()).toContain('quick brown fox');
    expect(files['speech.srt']).toMatch(/^1\n00:00:0\d,\d{3} --> 00:00:\d\d,\d{3}\n/);
    expect(files['speech.vtt']).toMatch(/^WEBVTT\n\n00:00:0\d\.\d{3} --> /);
    await expect(page.locator('[data-tool-statement]')).toContainText(/English \(detected\)/);
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('says so for a damaged file and for silence', async ({ page }) => {
    test.setTimeout(300_000);
    const errors = watchErrors(page);
    const external = watchExternal(page);
    await openTool(page, 'transcribe-audio');
    await getEngine(page, 240_000);
    await drop(page, fx('corrupt.mp3'));
    await page.getByRole('button', { name: 'Transcribe' }).click();
    await expect(toolError(page)).toContainText('could not be read', { timeout: 60_000 });
    await drop(page, fx('silence.wav'));
    await page.getByRole('button', { name: 'Transcribe' }).click();
    await expect(toolError(page)).toContainText('No speech was found', { timeout: 60_000 });
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });
});

/** Decode a PNG download in the page and return its size and the alpha of the four corners and the centre. */
async function probePng(page: Page, buf: Buffer) {
  return page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const c = new OffscreenCanvas(bmp.width, bmp.height);
    const g = c.getContext('2d')!;
    g.drawImage(bmp, 0, 0);
    const at = (x: number, y: number) => Array.from(g.getImageData(x, y, 1, 1).data);
    const w = bmp.width, h = bmp.height;
    return { w, h, corners: [at(2, 2), at(w - 3, 2), at(2, h - 3), at(w - 3, h - 3)], centre: at(Math.floor(w / 2), Math.floor(h / 2)) };
  }, buf.toString('base64'));
}

test.describe('image-to-text', () => {
  test('reads printed text with a confidence score @mobile', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = watchErrors(page);
    const external = watchExternal(page);
    await openTool(page, 'image-to-text');
    await expect(page.locator('[data-engine]')).toContainText('7 MB');
    await getEngine(page);
    await drop(page, fx('printed-text.png'));
    const text = page.locator('[data-ocr-text]').first();
    await expect(text).toHaveValue(/48213/, { timeout: 90_000 });
    const value = await text.inputValue();
    expect(value).toMatch(/Invoice number 48213/);
    expect(value).toMatch(/oranges and green apples/);
    await expect(page.locator('[data-ocr-confidence]').first()).toContainText(/Confidence \d+%/);
    const txt = (await readDownload(await downloadResult(page))).toString('utf8');
    expect(txt).toContain('Total due by Friday');
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('says so when a file is not an image', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    const external = watchExternal(page);
    await openTool(page, 'image-to-text');
    await getEngine(page);
    await drop(page, fx('corrupt.png'));
    await expect(toolError(page)).toContainText('could not be opened as an image');
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });
});

test.describe('remove-background', () => {
  test('makes the background transparent @mobile', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = watchErrors(page);
    const external = watchExternal(page);
    await openTool(page, 'remove-background');
    await expect(page.locator('[data-engine]')).toContainText('56 MB');
    await drop(page, fx('subject.png'));
    await getEngine(page, 180_000);
    const png = await readDownload(await downloadResult(page));
    const p = await probePng(page, png);
    expect([p.w, p.h]).toEqual([480, 360]);
    for (const c of p.corners) expect(c[3]).toBeLessThan(20);
    expect(p.centre[3]).toBeGreaterThan(200);
    // A solid white background makes every pixel opaque.
    await page.getByRole('button', { name: 'White', exact: true }).click();
    await expect(page.locator('[data-tool-result]')).toContainText('solid background');
    const flat = await probePng(page, await readDownload(await downloadResult(page)));
    for (const c of flat.corners) expect(c).toEqual([255, 255, 255, 255]);
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('says so when the image is damaged', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = watchErrors(page);
    const external = watchExternal(page);
    await openTool(page, 'remove-background');
    await getEngine(page, 180_000);
    await drop(page, fx('corrupt.png'));
    await expect(toolError(page)).toContainText('could not be opened as an image', { timeout: 60_000 });
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });
});

test.describe('upscale-image', () => {
  test('doubles the size exactly @mobile', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = watchErrors(page);
    const external = watchExternal(page);
    await openTool(page, 'upscale-image');
    await expect(page.locator('[data-engine]')).toContainText('35 MB');
    await drop(page, fx('small.png'));
    await expect(page.locator('[data-up-info]')).toContainText('96 x 64 to 192 x 128');
    await getEngine(page, 180_000);
    await page.getByRole('button', { name: 'Upscale', exact: true }).click();
    const p = await probePng(page, await readDownload(await downloadResult(page)));
    expect([p.w, p.h]).toEqual([192, 128]);
    // The background colour (#fdf6e3) survives in the corners.
    for (const c of p.corners) { expect(Math.abs(c[0] - 0xfd)).toBeLessThan(12); expect(Math.abs(c[2] - 0xe3)).toBeLessThan(12); expect(c[3]).toBe(255); }
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('says so when the image is damaged', async ({ page }) => {
    const errors = watchErrors(page);
    const external = watchExternal(page);
    await openTool(page, 'upscale-image');
    await drop(page, fx('corrupt.png'));
    await expect(toolError(page)).toContainText('could not be opened as an image');
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });
});

test.describe('auto-captions', () => {
  test('makes editable captions, saves SRT and burns them in', async ({ page }) => {
    test.setTimeout(720_000);
    const errors = watchErrors(page);
    const external = watchExternal(page);
    await openTool(page, 'auto-captions');
    await drop(page, fx('speech.mp4'));
    await expect(page.getByRole('status').filter({ hasText: 'speech.mp4' })).toBeVisible();
    await getEngine(page, 240_000);
    await page.getByRole('button', { name: 'Make captions' }).click();
    const first = page.locator('[data-cue-text]').first();
    await expect(first).toHaveValue(/fox/i, { timeout: 600_000 });
    await expect(page.getByRole('button', { name: 'Burn into video' })).toBeEnabled({ timeout: 120_000 });
    await first.fill('Edited first caption');
    await first.blur();
    await page.getByRole('button', { name: 'Save SRT and VTT' }).click();
    const files = await resultFiles(page);
    expect(files['speech.srt']).toMatch(/^1\n00:00:\d\d,\d{3} --> 00:00:\d\d,\d{3}\nEdited first caption\n/);
    expect(files['speech.vtt']).toContain('Edited first caption');
    // A bad time is refused with a plain sentence.
    const start = page.locator('[data-cue-time=start]').first();
    await start.fill('soon');
    await start.blur();
    await expect(toolError(page)).toContainText('is not a time');
    await start.fill('00:00:00.000');
    await start.blur();
    await page.getByRole('button', { name: 'Burn into video' }).click();
    const dl = await downloadResult(page, /^Download speech-captioned/);
    const video = await readDownload(dl);
    expect(video.subarray(4, 8).toString('latin1')).toBe('ftyp');
    expect(video.length).toBeGreaterThan(2000);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('says so for a damaged video @mobile', async ({ page }) => {
    const errors = watchErrors(page);
    const external = watchExternal(page);
    await openTool(page, 'auto-captions');
    await drop(page, fx('corrupt.mp4'));
    await expect(toolError(page)).not.toBeEmpty();
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });
});

test('ai tool pages pass axe', async ({ page }) => {
  test.setTimeout(120_000);
  const external = watchExternal(page);
  for (const slug of SLUGS) {
    await openTool(page, slug);
    await expectNoA11yViolations(page);
  }
  expect(external).toEqual([]);
});
