import { test, expect } from '@playwright/test';
import { expectNoA11yViolations, expectNoHorizontalScroll, watchErrors } from './helpers';

test('search inside a section filters its tools, keeps ?q=, and clears with Escape @mobile', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/pdf');
  const cards = page.locator('[data-find]:visible');
  const total = await cards.count();
  expect(total).toBeGreaterThan(5);
  const input = page.getByRole('searchbox', { name: 'Filter tools in PDF' });
  await input.fill('merge');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Merge PDFs');
  await expect(page.locator('[data-cat-status]')).toHaveText(`1 of ${total} tools match`);
  await expect(page).toHaveURL(/\?q=merge$/);
  await input.fill('zzqx nothing');
  await expect(page.locator('[data-cat-empty]')).toBeVisible();
  await expect(page.locator('[data-cat-sec]:visible')).toHaveCount(0);
  await input.press('Escape');
  await expect(cards).toHaveCount(total);
  await expect(page).toHaveURL(/\/pdf$/);
  await expectNoHorizontalScroll(page);
  await expectNoA11yViolations(page);
  expect(errors).toEqual([]);
});

test('a shared ?q= link opens with the search applied', async ({ page }) => {
  await page.goto('/image?q=heic');
  await expect(page.getByRole('searchbox', { name: 'Filter tools in Images' })).toHaveValue('heic');
  const n = await page.locator('[data-find]:visible').count();
  expect(n).toBeGreaterThan(0);
  for (const name of await page.locator('[data-find]:visible .tool-card__name').allTextContents()) expect(name.length).toBeGreaterThan(0);
});

test('cards in a grid share one height and width', async ({ page }) => {
  await page.goto('/image');
  const sizes = await page.locator('.tool-grid').last().locator('.tool-card').evaluateAll((els) =>
    els.map((e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; }));
  expect(new Set(sizes).size).toBe(1);
});

test.describe('desktop sidebar groups', () => {
  test.skip(({ isMobile }) => !!isMobile, 'sidebar is desktop only');
  test('recent tools show with section dots, fold and stay folded, and can be cleared', async ({ page }) => {
    await page.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('helpytools:recent', JSON.stringify(['compress-image', 'word-counter'])); } });
    await page.goto('/merge-pdf');
    const recent = page.locator('[data-sidebar] [data-side-recent]');
    await expect(recent.locator('a.side__item')).toHaveCount(2);
    await expect(recent.locator('.side__dot')).toHaveCount(2);
    await recent.locator('summary').click();
    await expect(recent).not.toHaveAttribute('open', '');
    await page.reload();
    await expect(recent).not.toHaveAttribute('open', '');
    await recent.locator('summary').click();
    await recent.getByRole('button', { name: 'Clear this list' }).click();
    await expect(recent).toBeHidden();
  });
});

test.describe('top bar', () => {
  test.skip(({ isMobile }) => !!isMobile, 'top bar is desktop only');
  test('shows a quiet note instead of tool links, a language menu, and warm is the default theme', async ({ page }) => {
    await page.goto('/merge-pdf');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'warm');
    await expect(page.locator('.topbar a.tq')).toHaveCount(0);
    await expect(page.locator('.topbar__note')).toContainText('nothing uploaded');
    await page.getByLabel('Language: English').click();
    const menu = page.getByRole('group', { name: 'Language' });
    await expect(menu).toContainText('English');
    await expect(menu).toContainText('Coming soon');
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await page.goto('/compress-pdf');
    await expect(page.locator('.topbar__note')).toContainText('MB engine');
  });
});
