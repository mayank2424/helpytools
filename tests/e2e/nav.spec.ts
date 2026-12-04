import { test, expect } from '@playwright/test';
import { expectNoA11yViolations, expectNoHorizontalScroll, watchErrors } from './helpers';

const CATS = 12;

test.describe('desktop sidebar', () => {
  test('lists every category with a count and marks where you are', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/image');
    const side = page.locator('[data-sidebar]');
    await expect(side).toBeVisible();
    const cats = side.locator('.side__cat');
    await expect(cats).toHaveCount(CATS);
    for (const n of await cats.locator('.side__count').allTextContents()) expect(n.trim()).toMatch(/^\d+ tools$/);
    await expect(side.locator('.side__cat[aria-current="page"]')).toContainText('Image');

    await page.goto('/merge-pdf');
    await expect(side.locator('.side__cat[aria-current="page"]')).toContainText('PDF');
    await expect(side.locator('.side__sub')).toContainText('Merge PDF');
    await expect(side.locator('.side__sub a[aria-current="page"]')).toHaveText('Merge PDFs');
    expect(errors).toEqual([]);
  });

  test('collapses to an icon rail and remembers it', async ({ page }) => {
    await page.goto('/');
    const toggle = page.locator('[data-side-toggle]');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await toggle.click();
    await expect(page.locator('html')).toHaveAttribute('data-side', 'rail');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    const width = async () => (await page.locator('[data-sidebar]').boundingBox())!.width;
    await expect.poll(width).toBeLessThanOrEqual(72);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-side', 'rail');
    await page.locator('[data-side-toggle]').click();
    await expect(page.locator('html')).not.toHaveAttribute('data-side', 'rail');
    await expect.poll(width).toBeGreaterThan(200);
  });

  test('never scrolls sideways at 1024 and 1440', async ({ page }) => {
    for (const width of [1024, 1100, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ['/', '/image', '/merge-pdf', '/image-editor', '/markdown-table-generator']) {
        await page.goto(path);
        await expectNoHorizontalScroll(page);
      }
    }
  });

  test('your kit: pinned tools sit in the sidebar and open with 1 to 9, but not while typing', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('helpytools:row', JSON.stringify(['merge-pdf', 'compress-image'])));
    await page.goto('/image');
    const kit = page.locator('[data-sidebar] [data-row-list]');
    await expect(kit.getByRole('link', { name: /Merge PDF/ })).toBeVisible();
    await expect(kit.locator('.kitkey__n').first()).toHaveText('1');
    await page.keyboard.press('2');
    await expect(page).toHaveURL(/\/compress-image$/);

    await page.goto('/');
    await page.locator('[data-home-search] input').click();
    await page.keyboard.press('1');
    await expect(page.locator('[data-home-search] input')).toHaveValue('1');
    await expect(page).toHaveURL(/\/$/);
  });

  test('corrupt saved state falls back to defaults', async ({ page }) => {
    const errors = watchErrors(page);
    await page.addInitScript(() => {
      localStorage.setItem('helpytools:row', '{not json');
      localStorage.setItem('helpytools:recent', '[[[');
      localStorage.setItem('helpytools:sidebar', 'sideways');
    });
    await page.goto('/');
    await expect(page.locator('[data-sidebar]')).toBeVisible();
    await expect(page.locator('html')).not.toHaveAttribute('data-side', 'rail');
    expect(errors).toEqual([]);
  });

  test('sidebar pages pass axe in light and dark', async ({ page }) => {
    await page.goto('/merge-pdf');
    await expectNoA11yViolations(page);
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.reload();
    await expectNoA11yViolations(page);
  });
});

test.describe('phone navigation', () => {
  test('bottom tabs, browse sheet, and nothing hidden under the tab bar @mobile', async ({ page }) => {
    test.skip(test.info().project.name !== 'mobile', 'phone layout only');
    const errors = watchErrors(page);
    await page.goto('/merge-pdf');
    await expect(page.locator('[data-sidebar]')).toBeHidden();
    const tabs = page.getByRole('navigation', { name: 'Quick navigation' });
    await expect(tabs).toBeVisible();
    for (const name of ['Home', 'Browse', 'Search', 'Pinned', 'More']) await expect(tabs.getByRole('button', { name }).or(tabs.getByRole('link', { name }))).toBeVisible();

    await tabs.getByRole('button', { name: 'Browse' }).click();
    const sheet = page.getByRole('dialog', { name: 'Browse tools' });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('link')).toHaveCount(CATS);
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();

    await tabs.getByRole('button', { name: 'More' }).click();
    await expect(page.getByRole('dialog', { name: 'More' }).getByRole('link', { name: 'Privacy' })).toBeVisible();
    await page.keyboard.press('Escape');

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const last = page.locator('.site-footer__fine');
    const lastBox = (await last.boundingBox())!;
    const barBox = (await tabs.boundingBox())!;
    expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(barBox.y + 1);
    await expectNoHorizontalScroll(page);
    await expectNoA11yViolations(page);
    expect(errors).toEqual([]);
  });
});
