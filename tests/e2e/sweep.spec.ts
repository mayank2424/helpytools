/**
 * Site-wide sweep: every page loads, mounts, logs no errors, breaks no CSP rule, contacts no third party and has no
 * horizontal scroll. Run it against the dev server, and against the real Worker (PORT=3211) to check the CSP.
 */
import { test, expect, type Page } from '@playwright/test';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { watchErrors, watchExternal, expectNoHorizontalScroll } from './helpers';

const TOOLS_DIR = join(process.cwd(), 'src/tools');
const slugs = readdirSync(TOOLS_DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(TOOLS_DIR, d.name, 'meta.ts')))
  .filter((d) => !/hidden:\s*true/.test(readFileSync(join(TOOLS_DIR, d.name, 'meta.ts'), 'utf8')))
  .map((d) => d.name)
  .sort();
const CATS = ['pdf', 'image', 'video', 'audio', 'text', 'dev', 'everyday', 'mac', 'receipts'];
const PAGES = ['/', ...CATS.map((c) => `/${c}`), '/chain', '/chain?steps=heic-to-jpg,resize-image,remove-exif', '/privacy', '/open', '/search?q=pdf', '/for', '/for/designers', '/for/developers', '/for/devrel', '/for/filmmakers', '/for/creators', '/for/students'];

async function watchCsp(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  return () => page.evaluate(() => (window as unknown as { __csp: string[] }).__csp || []);
}

test.describe.configure({ mode: 'parallel' });

for (const slug of slugs) {
  test(`tool page /${slug} loads cleanly @mobile`, async ({ page }) => {
    const errors = watchErrors(page);
    const external = watchExternal(page);
    const csp = await watchCsp(page);
    const res = await page.goto(`/${slug}`);
    expect(res?.status()).toBe(200);
    const root = page.locator('[data-tool-root]');
    await expect(root).not.toHaveAttribute('aria-busy', 'true', { timeout: 30_000 });
    await expect(root).not.toBeEmpty();
    await expect(page.locator('h1')).toHaveCount(1);
    await page.waitForTimeout(300);
    await expectNoHorizontalScroll(page);
    expect(await csp()).toEqual([]);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });
}

for (const path of PAGES) {
  test(`page ${path} loads cleanly @mobile`, async ({ page }) => {
    const errors = watchErrors(page);
    const external = watchExternal(page);
    const csp = await watchCsp(page);
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await page.waitForLoadState('networkidle');
    await expectNoHorizontalScroll(page);
    expect(await csp()).toEqual([]);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });
}

test('unknown paths get the 404 page', async ({ page }) => {
  const res = await page.goto('/this-tool-does-not-exist');
  expect(res?.status()).toBe(404);
  await expect(page.locator('h1')).toContainText(/not found/i);
});

test('palette finds tools by synonyms', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Meta+k');
  const input = page.locator('#palette input');
  await expect(input).toBeFocused();
  for (const [q, slug] of [['shrink pdf', 'compress-pdf'], ['combine pdf', 'merge-pdf'], ['iphone photo', 'heic-to-jpg'], ['jwt', 'jwt-decoder']] as const) {
    await input.fill(q);
    await expect(page.locator(`#pal-${slug}`)).toBeVisible();
  }
});
