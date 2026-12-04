import { test, expect, type Page } from '@playwright/test';
import { openTool, drop, fixture, downloadResult, readDownload, watchErrors, watchExternal, toolError, expectNoA11yViolations, expectNoHorizontalScroll } from './helpers';

/** The seven tools finished on 4 Dec: receipts, Mac audio helpers, burn subtitles and the colour picker. */

function guard(page: Page) {
  const errors = watchErrors(page);
  const external = watchExternal(page);
  return () => { expect(errors).toEqual([]); expect(external).toEqual([]); };
}

const statement = (page: Page) => page.locator('[data-tool-statement]');

const LOG = `commit 1111111111111111111111111111111111111111
Author: Sam <sam@example.com>
Date:   2026-03-02 23:10:00 +0530

    Add the export button

 3 files changed, 120 insertions(+), 4 deletions(-)

commit 4444444444444444444444444444444444444444
Author: Sam <sam@example.com>
Date:   Wed Mar 4 02:15:09 2026 +0100

    Fix typo

 1 file changed, 1 insertion(+)
`;

test.describe('receipts', () => {
  test.use({ locale: 'en-US' });

  test('meeting cost receipt: minutes, live cost, receipt, empty room @mobile', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'meeting-cost-receipt');
    await page.locator('[data-minutes]').fill('30');
    // Defaults: 4 people at 75 an hour and 2 at 95 an hour = 490 an hour, so 30 minutes = 245.
    await expect(page.locator('[data-cost]')).toHaveText('$245');
    await page.locator('[data-print]').click();
    await expect(statement(page)).toContainText('Meeting receipt');
    await expect(statement(page)).toContainText('$245');
    await page.getByRole('button', { name: 'Reset' }).click();
    await page.locator('[data-print]').click();
    await expect(toolError(page)).toContainText('Start the clock');
    await expectNoHorizontalScroll(page);
    await expectNoA11yViolations(page);
    done();
  });

  test('meeting cost receipt: the clock ticks', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'meeting-cost-receipt');
    await page.locator('[data-start]').click();
    await expect(page.locator('[data-time]')).not.toHaveText('0:00', { timeout: 3000 });
    await page.locator('[data-start]').click();
    const t = await page.locator('[data-time]').textContent();
    await page.waitForTimeout(1200);
    await expect(page.locator('[data-time]')).toHaveText(t!);
    done();
  });

  test('subscriptions statement: paste, totals, receipt, bad paste @mobile', async ({ page }) => {
    const done = guard(page);
    await page.goto('/');
    await page.evaluate(() => localStorage.removeItem('helpytools:subscriptions'));
    await openTool(page, 'subscriptions-statement');
    await page.getByText('Paste a list instead').click();
    await page.getByLabel('One per line: name, price, how often').fill('Music, 10, month\nBackup 60 yearly');
    await page.getByRole('button', { name: 'Add these' }).click();
    await expect(page.locator('.stat-row')).toContainText('$15.00');
    await expect(page.locator('.stat-row')).toContainText('$180');
    await page.locator('[data-print]').click();
    await expect(statement(page)).toContainText('Subscriptions statement');
    await expect(statement(page)).toContainText('$180');
    // Saved locally for next time.
    await page.reload();
    await expect(page.locator('.stat-row')).toContainText('$180');
    await page.getByText('Paste a list instead').click();
    await page.getByLabel('One per line: name, price, how often').fill('no prices here');
    await page.getByRole('button', { name: 'Add these' }).click();
    await expect(toolError(page)).toContainText('No prices found');
    await expectNoHorizontalScroll(page);
    await expectNoA11yViolations(page);
    done();
  });

  test('git year receipt: paste a log, receipt, not a log @mobile', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'git-year-receipt');
    await page.locator('[data-log]').fill(LOG);
    await expect(page.locator('.stat-row')).toContainText('+121');
    await expect(page.locator('.stat-row')).toContainText('-4');
    await page.locator('[data-print]').click();
    await expect(statement(page)).toContainText('Git year 2026');
    await expect(statement(page)).not.toContainText('Add the export button');
    await page.locator('[data-log]').fill('hello world');
    await expect(toolError(page)).toContainText('No commits found');
    await expectNoHorizontalScroll(page);
    await expectNoA11yViolations(page);
    done();
  });
});

test.describe('burn subtitles', () => {
  test('burns an SRT into a video and rejects a broken one', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Video encoding in headless WebKit is not reliable.');
    test.setTimeout(90_000);
    const done = guard(page);
    await openTool(page, 'burn-subtitles');
    await drop(page, fixture('video/clip-640.mp4'));
    const subsInput = page.locator('[data-tool-root] input[type=file]').nth(1);
    await subsInput.setInputFiles(fixture('video/corrupt.srt'));
    await expect(toolError(page)).toContainText('No subtitles found');
    await subsInput.setInputFiles(fixture('video/clip.srt'));
    await expect(page.locator('[data-subs-status]')).toContainText('2 subtitles');
    await page.getByRole('button', { name: 'Burn subtitles' }).click();
    const buf = await readDownload(await downloadResult(page));
    expect(buf.subarray(4, 8).toString('latin1')).toBe('ftyp');
    await expect(statement(page)).toContainText('Subtitle statement');
    await expectNoA11yViolations(page);
    done();
  });
});

test.describe('colour picker from image', () => {
  test('picks by click and by keyboard, rejects a broken image @mobile', async ({ page }) => {
    const done = guard(page);
    await openTool(page, 'color-picker-from-image');
    await drop(page, fixture('image/corrupt.png'));
    await expect(toolError(page)).not.toBeEmpty();
    await drop(page, fixture('image/photo.png'));
    const canvas = page.locator('[data-pick-canvas]');
    await expect(canvas).toBeVisible();
    await canvas.click({ position: { x: 10, y: 10 } });
    await expect(page.locator('[data-picked]')).toContainText(/#[0-9A-F]{6}/);
    await canvas.focus();
    for (let i = 0; i < 5; i++) await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-picked]')).toContainText('Pixel');
    await expectNoHorizontalScroll(page);
    await expectNoA11yViolations(page);
    done();
  });
});
