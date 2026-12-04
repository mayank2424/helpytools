import { test, expect, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { openTool, drop, fixture, downloadResult, readDownload, watchErrors, toolError, expectNoA11yViolations, expectNoHorizontalScroll, watchExternal } from './helpers';

const F = (name: string) => fixture(`social/${name}`);

/** Width and height of a PNG or JPEG, read from its header. */
function imageSize(b: Uint8Array): { w: number; h: number; type: 'png' | 'jpeg' } {
  if (b[0] === 0x89 && b[1] === 0x50) {
    const v = new DataView(b.buffer, b.byteOffset);
    return { w: v.getUint32(16), h: v.getUint32(20), type: 'png' };
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      const len = (b[i + 2] << 8) | b[i + 3];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8], type: 'jpeg' };
      i += 2 + len;
    }
  }
  throw new Error('Not a PNG or JPEG');
}

async function zipOf(page: Page) {
  const dl = await downloadResult(page, /^Download all/);
  return unzipSync(new Uint8Array(await readDownload(dl)));
}

test.describe('social image tools', () => {
  test('social image sizes exports every checked slot at its exact size @mobile', async ({ page }) => {
    const errors = watchErrors(page);
    const external = watchExternal(page);
    await openTool(page, 'social-image-sizes');
    await drop(page, F('photo.jpg'));
    await expect(page.getByRole('button', { name: /^Export \d+ images$/ })).toBeEnabled();
    // Keep only X and LinkedIn to keep the test quick.
    for (const p of ['Instagram', 'Facebook', 'YouTube', 'TikTok', 'Pinterest', 'Bluesky']) await page.getByRole('button', { name: `Select no ${p} sizes` }).click();
    await expect(page.getByRole('button', { name: 'Export 8 images' })).toBeEnabled();
    // Move one crop on its own with the keyboard.
    await page.getByRole('img', { name: /X Header crop/ }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('button', { name: 'Reset the crop for X Header' })).toBeVisible();
    await page.getByRole('button', { name: 'Export 8 images' }).click();
    const files = await zipOf(page);
    const names = Object.keys(files).sort();
    expect(names).toEqual(['linkedin-background-1584x396.jpg', 'linkedin-company-cover-1512x256.jpg', 'linkedin-company-logo-400x400.jpg', 'linkedin-post-1200x627.jpg', 'linkedin-profile-400x400.jpg', 'x-header-1500x500.jpg', 'x-post-1600x900.jpg', 'x-profile-400x400.jpg']);
    for (const n of names) {
      const [, w, hgt] = /-(\d+)x(\d+)\.jpg$/.exec(n)!;
      expect(imageSize(files[n]), n).toEqual({ w: Number(w), h: Number(hgt), type: 'jpeg' });
    }
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('social image sizes says so for a corrupt image', async ({ page }) => {
    const errors = watchErrors(page);
    const external = watchExternal(page);
    await openTool(page, 'social-image-sizes');
    await drop(page, F('corrupt.jpg'));
    await expect(toolError(page)).toContainText(/corrupt\.jpg/);
    await expect(page.getByRole('button', { name: /^Export/ })).toBeHidden();
    await drop(page, F('notes.txt'));
    await expect(toolError(page)).toContainText(/notes\.txt is not a supported file/);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('social tool pages pass axe', async ({ page }) => {
    const external = watchExternal(page);
    await openTool(page, 'social-image-sizes');
    await drop(page, F('photo.jpg'));
    await expect(page.getByRole('button', { name: /^Export \d+ images$/ })).toBeEnabled();
    await expectNoA11yViolations(page);
    expect(external).toEqual([]);
  });
});
