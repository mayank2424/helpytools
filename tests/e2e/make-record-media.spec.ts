import { test, expect, type Page } from '@playwright/test';
import { openTool, downloadResult, readDownload, watchErrors, watchExternal, expectNoA11yViolations, expectNoHorizontalScroll } from './helpers';

/** Screen and webcam recorders with Chromium's fake capture devices. Chromium only. */
test.use({
  permissions: ['camera', 'microphone'],
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--auto-select-desktop-capture-source=Entire screen'] },
});
test.skip(({ browserName }) => browserName !== 'chromium', 'Fake capture devices are a Chromium feature.');

function guard(page: Page) {
  const errors = watchErrors(page);
  const external = watchExternal(page);
  return () => { expect(errors).toEqual([]); expect(external).toEqual([]); };
}

/** The file starts like a WebM (EBML) or an MP4 (ftyp box). */
function isVideo(buf: Buffer): boolean {
  return buf.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) || buf.subarray(4, 8).toString() === 'ftyp';
}

test.describe('make-record recorders', () => {
  test('screen recorder records, pauses and saves a video', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'screen-recorder');
    await expect(page.getByRole('status').filter({ hasText: 'Recordings are saved as' })).toBeVisible();
    await page.locator('[data-rec-start]').click();
    await expect(page.locator('[data-stop]')).toBeVisible();
    await page.waitForTimeout(1200);
    await page.locator('[data-pause]').click();
    await expect(page.locator('[data-pause]')).toHaveText('Resume');
    await page.locator('[data-pause]').click();
    await page.waitForTimeout(800);
    await page.locator('[data-stop]').click();
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toMatch(/^screen-recording-[\d-]+\.(mp4|webm)$/);
    const buf = await readDownload(dl);
    expect(buf.length).toBeGreaterThan(1000);
    expect(isVideo(buf)).toBe(true);
    await expect(page.getByLabel('Your screen recording')).toBeVisible();
    await expectNoA11yViolations(page);
    done();
  });

  test('webcam recorder lists the camera, records and plays back @mobile', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'webcam-recorder');
    await page.locator('[data-camera]').click();
    await expect(page.locator('[data-record]')).toBeVisible();
    await expect(page.getByLabel('Camera', { exact: true }).locator('option')).not.toHaveCount(0);
    await page.getByRole('checkbox', { name: 'Mirror the preview' }).uncheck();
    await expect(page.getByLabel('Camera preview')).not.toHaveClass(/is-mirrored/);
    await page.locator('[data-record]').click();
    await page.waitForTimeout(1500);
    await page.locator('[data-stop]').click();
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toMatch(/^webcam-recording-[\d-]+\.(mp4|webm)$/);
    const buf = await readDownload(dl);
    expect(buf.length).toBeGreaterThan(1000);
    expect(isVideo(buf)).toBe(true);
    await expect(page.getByLabel('Your webcam recording')).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectNoA11yViolations(page);
    done();
  });
});
