import { expect, type Page, type Download } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const FIX = join(process.cwd(), 'tests', 'fixtures');
export const fixture = (name: string) => join(FIX, name);

/** Collect console errors and page errors for the whole test. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  // Playwright's init scripts also run in sandboxed preview frames (html-viewer), where Chrome blocks them by design.
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource.*404|Blocked script execution in 'about:(srcdoc|blank)' because the document's frame is sandboxed/.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

/** Open a tool page and wait until its UI has mounted. */
export async function openTool(page: Page, slug: string) {
  await page.goto(`/${slug}`);
  await expect(page.locator('[data-tool-root]')).not.toHaveAttribute('aria-busy', 'true');
}

/** Choose files through the tool's drop zone input. */
export async function drop(page: Page, files: string | string[]) {
  await page.locator('[data-tool-root] input[type=file]').first().setInputFiles(files);
}

/** Wait for the result panel and return the first download (via the primary Download button). */
export async function downloadResult(page: Page, buttonName: RegExp = /^Download( all|$)/): Promise<Download> {
  const result = page.locator('[data-tool-result]');
  await expect(result).toBeVisible({ timeout: 45_000 });
  const [dl] = await Promise.all([page.waitForEvent('download'), result.getByRole('button', { name: buttonName }).first().click()]);
  return dl;
}

export async function readDownload(dl: Download): Promise<Buffer> {
  const p = await dl.path();
  return readFileSync(p!);
}

export async function expectNoA11yViolations(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
}

export async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

/** The tool's user-facing error region. */
export const toolError = (page: Page) => page.locator('[data-tool-error]');

/**
 * Record every request to an origin other than the dev server. Tools must never contact third parties
 * (the production CSP would block it anyway). Assert `expect(external).toEqual([])` at the end of a test.
 */
export function watchExternal(page: Page): string[] {
  const external: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (!['localhost', '127.0.0.1'].includes(u.hostname) && !['data:', 'blob:'].includes(u.protocol)) external.push(r.url());
  });
  return external;
}
