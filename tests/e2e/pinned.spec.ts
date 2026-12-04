import { test, expect } from '@playwright/test';
import { expectNoA11yViolations, expectNoHorizontalScroll, watchErrors } from './helpers';

test('favourite a tool, see it on the Pinned page, then remove it @mobile', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/merge-pdf');
  const fav = page.locator('[data-fav]');
  await expect(fav).toHaveAttribute('aria-pressed', 'false');
  await fav.click();
  await expect(fav).toHaveAttribute('aria-pressed', 'true');
  await expect(fav).toContainText('In your favourites');

  await page.goto('/pinned');
  const favs = page.locator('[data-list-favs]');
  await expect(favs.locator('.pcard')).toHaveCount(1);
  await expect(favs).toContainText('Merge PDFs');
  await expect(page.locator('[data-empty-kit]')).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectNoA11yViolations(page);
  await favs.getByRole('button', { name: 'Remove Merge PDFs from favourites' }).click();
  await expect(favs.locator('.pcard')).toHaveCount(0);
  await expect(page.locator('[data-empty-favs]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('pinned tools show with their key on the Pinned page', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('helpytools:row', JSON.stringify(['compress-image', 'merge-pdf'])));
  await page.goto('/pinned');
  const kit = page.locator('[data-list-kit]');
  await expect(kit.locator('.pcard')).toHaveCount(2);
  await expect(kit.locator('.pcard__key').nth(1)).toHaveText('2');
  await expect(page.locator('[data-n-kit]')).toHaveText('2');
});

test('progress lives on Your tools, not home; the levels switch hides it and forgets progress', async ({ page }) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('helpytools:progress', JSON.stringify({ jobs: 4, streak: 1, lastDay: '2026-12-04', cats: ['pdf', 'image'], badges: ['first-job'] })); } });
  await page.goto('/');
  await expect(page.locator('[data-passport]')).toHaveCount(0);
  await page.goto('/pinned');
  const passport = page.locator('[data-passport]');
  await expect(passport.locator('[data-pp-level]')).toHaveText('Level 2');
  await expect(passport.locator('.pstamp.is-stamped')).toHaveCount(2);
  await page.locator('.game-switch').click();
  await expect(passport).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('helpytools:progress'))).toBeNull();
});

test('footer sits at the bottom of a short page and links to every section', async ({ page }) => {
  await page.goto('/pinned');
  const footer = page.locator('.site-footer');
  await expect(footer).toBeVisible();
  await expect(footer.getByRole('navigation', { name: 'Sections' }).getByRole('link')).toHaveCount(12);
  const box = (await footer.boundingBox())!;
  const docH = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(Math.round(box.y + box.height)).toBeGreaterThanOrEqual(docH - 2 - (test.info().project.name === 'mobile' ? 80 : 0));
});

test('section tabs on the home page switch with click and arrow keys', async ({ page }) => {
  await page.goto('/');
  const tabs = page.getByRole('tablist', { name: 'Sections' });
  await tabs.getByRole('tab', { name: 'Images' }).click();
  await expect(page.locator('#cat-image')).toBeVisible();
  await expect(page.locator('#cat-pdf')).toBeHidden();
  await page.keyboard.press('ArrowRight');
  await expect(tabs.getByRole('tab', { name: 'Video' })).toBeFocused();
  await expect(page.locator('#cat-video')).toBeVisible();
});

test('Safari gets an Install app button with the Add to Dock steps', async ({ page }) => {
  test.skip(test.info().project.name !== 'webkit', 'Safari only');
  await page.goto('/');
  const btn = page.locator('.topbar [data-install]');
  await expect(btn).toBeVisible();
  await btn.click();
  const dlg = page.getByRole('dialog', { name: 'Install HelpyTools' });
  await expect(dlg).toBeVisible();
  await expect(dlg).toContainText('Add to Dock');
});
