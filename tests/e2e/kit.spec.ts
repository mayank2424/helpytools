import { test, expect } from '@playwright/test';
import { openTool, drop, fixture, downloadResult, readDownload, watchErrors, toolError, expectNoA11yViolations } from './helpers';

test.describe('kit', () => {
  test('run a tool, download, statement, send to tray', async ({ page }) => {
    const errors = watchErrors(page);
    await openTool(page, 'kit-demo');
    await drop(page, fixture('hello.txt'));
    await expect(page.getByText('hello.txt')).toBeVisible();
    await page.getByRole('button', { name: 'Uppercase' }).click();
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toBe('hello-upper.txt');
    expect((await readDownload(dl)).toString()).toBe('HELLO FNROW\n');
    const st = page.locator('[data-tool-statement]');
    await expect(st.getByText('UPPERCASE STATEMENT', { exact: false })).toBeVisible();
    const [png] = await Promise.all([page.waitForEvent('download'), st.getByRole('button', { name: 'Save image' }).click()]);
    const buf = await readDownload(png);
    expect(buf.subarray(1, 4).toString()).toBe('PNG');
    expect(buf.readUInt32BE(16)).toBe(1200);
    expect(buf.readUInt32BE(20)).toBe(675);
    await page.getByRole('button', { name: 'Add to tray' }).click();
    await expect(page.locator('#tray-button')).toBeVisible();
    await expect(page.locator('#tray-button [data-tray-count]')).toHaveText('1');
    await page.locator('#tray-button').click();
    await expect(page.locator('#tray')).toBeVisible();
    await expect(page.locator('#tray').getByText('hello-upper.txt')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('wrong file type shows a plain message', async ({ page }) => {
    await openTool(page, 'kit-demo');
    await drop(page, fixture('not-text.png'));
    await expect(toolError(page)).toContainText('not a text file');
  });

  test('worker failure is reported, cancel works', async ({ page }) => {
    await openTool(page, 'kit-demo');
    await drop(page, fixture('fail.txt'));
    await page.getByRole('button', { name: 'Uppercase' }).click();
    await expect(toolError(page)).toContainText('asked to fail');
    await page.getByRole('button', { name: 'Remove fail.txt' }).click();
    await drop(page, fixture('slow.txt'));
    await page.getByRole('button', { name: 'Uppercase' }).click();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.locator('[data-tool-result]')).toBeHidden();
    await expect(toolError(page)).toBeHidden();
  });

  test('palette finds tools by keyword and opens with keyboard', async ({ page }) => {
    // On the home page "/" focuses the hero search instead; everywhere else it opens the palette.
    await page.goto('/privacy');
    await page.keyboard.press('/');
    const input = page.getByRole('combobox', { name: 'Search tools' });
    await expect(input).toBeFocused();
    await expect(page.locator('[data-palette-status]')).not.toHaveText('Loading tools');
    await input.fill('zzzzqqqq');
    await expect(page.locator('[data-palette-status]')).toContainText('No tool matches');
    await page.keyboard.press('Escape');
    await expect(page.locator('#palette')).toBeHidden();
  });

  test('pin to your kit and open with a key', async ({ page }) => {
    await page.goto('/privacy');
    await page.evaluate(() => localStorage.setItem('helpytools:row', JSON.stringify(['kit-demo'])));
    await page.reload();
    await expect(page.locator('[data-sidebar] [data-row-list] a.kitkey__a')).toHaveCount(1);
    await page.keyboard.press('1');
    await expect(page).toHaveURL(/\/kit-demo$/);
    await expect(page.locator('[data-pin]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-pin]').click();
    await expect(page.locator('[data-pin]')).toHaveAttribute('aria-pressed', 'false');
  });

  test('chain hands the result to the next step', async ({ page }) => {
    await page.goto('/kit-demo?chain=kit-demo,kit-demo&step=0');
    await expect(page.locator('[data-chain]')).toContainText('step 1 of 2');
    await drop(page, fixture('hello.txt'));
    await page.getByRole('button', { name: 'Uppercase' }).click();
    await page.getByRole('button', { name: /Next step/ }).click();
    await expect(page).toHaveURL(/step=1/);
    await expect(page.getByText('hello-upper.txt')).toBeVisible();
  });

  test('tool page passes axe', async ({ page }) => {
    await openTool(page, 'kit-demo');
    await expectNoA11yViolations(page);
  });
});
