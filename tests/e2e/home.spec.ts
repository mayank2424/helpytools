import { test, expect } from '@playwright/test';
import { watchErrors, watchExternal, expectNoA11yViolations, expectNoHorizontalScroll } from './helpers';

/** Home page: hero search, numbers band, most used and recently added. */
test('home search finds tools as you type and opens one with the keyboard @mobile', async ({ page }) => {
  const errors = watchErrors(page);
  const external = watchExternal(page);
  await page.goto('/');
  await page.keyboard.press('/');
  const input = page.getByRole('combobox', { name: 'Search tools' });
  await expect(input).toBeFocused();
  await input.fill('edit photo');
  const list = page.locator('#hs-list');
  await expect(list).toBeVisible();
  await expect(list.locator('[role=option]').first()).toContainText('Image editor');
  await input.fill('zzzzqqqq');
  await expect(list).toContainText('No tool matches');
  await input.fill('merge pdf');
  await expect(list.locator('[role=option]').first()).toContainText('Merge');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/merge-pdf$/);
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

test('home shows the numbers, most used and recently added, and passes axe @mobile', async ({ page }) => {
  await page.goto('/');
  const stats = page.getByRole('region', { name: 'HelpyTools in numbers' });
  await expect(stats).toContainText('toolkits');
  await expect(page.locator('.hero3, .topbar, .site-footer').getByText(/\d{3} (free )?tools/)).toHaveCount(0);
  await expect(stats).toContainText('categories');
  await expect(page.locator('.quick__grid li').first()).toContainText('Image editor');
  await expect(page.locator('.fresh__card').first()).toBeVisible();
  await page.getByRole('button', { name: 'heic to jpg' }).click();
  await expect(page.locator('#hs-list [role=option]').first()).toContainText('HEIC');
  await page.keyboard.press('Escape');
  await expectNoHorizontalScroll(page);
  await expectNoA11yViolations(page);
});

test('home chat view: switch in the top bar, ask in plain words, add a file, and remember the choice', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page.locator('[data-home-classic]')).toBeVisible();
  const view = page.getByRole('group', { name: 'Home view' });
  await view.getByRole('button', { name: 'Chat' }).click();
  await expect(view.getByRole('button', { name: 'Chat' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-chat-hi]')).toContainText('Helpy');
  const box = page.getByLabel('Ask Helpy what you need');
  await expect(box).toBeVisible();
  await box.fill('merge pdf');
  await expect(page.locator('[data-chat-live] .hchat__pill').first()).toContainText('Merge');
  await box.press('Enter');
  await expect(page.locator('.hchat__card').first()).toContainText('Merge');
  await page.setInputFiles('[data-chat-input]', { name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await expect(page.locator('.hchat__file')).toContainText('notes.json');
  await page.reload();
  await expect(page.getByLabel('Ask Helpy what you need')).toBeVisible();
  await view.getByRole('button', { name: 'Tools' }).click();
  await expect(page.locator('[data-home-classic]')).toBeVisible();
  await page.waitForTimeout(900);
  await expectNoA11yViolations(page);
  expect(errors).toEqual([]);
});

test('the "Drop to open" veil clears after a drop, in both home views', async ({ page }) => {
  await page.goto('/');
  const drop = async (sel: string) => {
    const dt = await page.evaluateHandle(() => { const d = new DataTransfer(); d.items.add(new File(['{"a":1}'], 'a.json', { type: 'application/json' })); return d; });
    await page.dispatchEvent(sel, 'dragenter', { dataTransfer: dt });
    await page.dispatchEvent(sel, 'dragover', { dataTransfer: dt });
    await expect(page.locator('#drop-veil')).toBeVisible();
    await page.dispatchEvent(sel, 'drop', { dataTransfer: dt });
    await expect(page.locator('#drop-veil')).toBeHidden();
  };
  await drop('[data-home-drop]');
  await page.goto('/');
  await page.getByRole('group', { name: 'Home view' }).getByRole('button', { name: 'Chat' }).click();
  await drop('[data-chat-form]');
  await expect(page.locator('.hchat__file')).toHaveCount(1);
});

test('pick a profession on home: its tools show, the pick is remembered, and its page groups tools by job @mobile', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  const pick = page.locator('[data-role="filmmakers"]');
  await pick.click();
  await expect(pick).toHaveAttribute('aria-pressed', 'true');
  const panel = page.locator('[data-role-panel="filmmakers"]');
  await expect(panel).toBeVisible();
  // The page scrolls to the opened tools, so the pick visibly does something.
  await expect(panel.getByRole('heading', { level: 3 })).toBeInViewport();
  await expect(panel.locator('.tool-card').first()).toBeInViewport({ ratio: 0.9 });
  await expect(panel.locator('.tool-card').first()).toContainText('Trim');
  await page.reload();
  await expect(page.locator('[data-role="filmmakers"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-role-panel="filmmakers"]').getByRole('link', { name: 'Open the full toolkit' }).click();
  await expect(page).toHaveURL(/\/for\/filmmakers$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cut, caption and deliver, with no upload wait.');
  await expect(page.locator('.role-head__eyebrow')).toHaveText('Toolkit for filmmakers and editors');
  await expect(page.getByRole('heading', { name: 'Captions and subtitles' })).toBeVisible();
  await expect(page.locator('.tool-card', { hasText: 'Timecode calculator' })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectNoA11yViolations(page);
  expect(errors).toEqual([]);
});

test('the all professions page lists six toolkits with their jobs and opens one @mobile', async ({ page }) => {
  await page.goto('/for');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('One free toolkit for the work you do.');
  await expect(page.locator('.rolex')).toHaveCount(6);
  const card = page.locator('.rolex', { hasText: 'For designers' });
  await expect(card).toContainText('Icons and SVG');
  await expectNoHorizontalScroll(page);
  await expectNoA11yViolations(page);
  await card.getByRole('link', { name: 'Open the toolkit for designers' }).click();
  await expect(page).toHaveURL(/\/for\/designers$/);
});
