import { test, expect, type Page } from '@playwright/test';
import { openTool, watchErrors, watchExternal, expectNoA11yViolations, expectNoHorizontalScroll } from './helpers';

/** Mac audio helpers, with Chromium's fake microphone and speakers. Chromium only. */
test.use({ permissions: ['microphone'], launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] } });
test.skip(({ browserName }) => browserName !== 'chromium', 'Fake devices are a Chromium feature.');

function guard(page: Page) {
  const errors = watchErrors(page);
  const external = watchExternal(page);
  return () => { expect(errors).toEqual([]); expect(external).toEqual([]); };
}

test.describe('mac audio helpers', () => {
  test('airpods mic check: lists the mic, meters it and records', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Fake microphones are a Chromium feature.');
    const done = guard(page);
    await openTool(page, 'airpods-mic-check');
    await page.locator('[data-check]').click();
    await expect(page.locator('[data-mic-info]')).toContainText('In use');
    await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow', /-?\d+/);
    await page.locator('[data-record]').click();
    await expect(page.locator('[data-mic-result]')).not.toBeEmpty({ timeout: 9000 });
    await expect(page.getByLabel('Your recording')).toBeVisible();
    await expectNoA11yViolations(page);
    done();
  });

  test('wrong audio output: plays left, right and lists outputs @mobile', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Fake devices are a Chromium feature.');
    const done = guard(page);
    await openTool(page, 'wrong-audio-output');
    await page.locator('[data-side=left]').click();
    await expect(page.locator('[data-played]')).toContainText('left side');
    await page.locator('[data-side=both]').click();
    await expect(page.locator('[data-played]')).toContainText('left and right');
    await page.locator('[data-find]').click();
    await expect(page.locator('.wo-out').first()).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectNoA11yViolations(page);
    done();
  });
});

