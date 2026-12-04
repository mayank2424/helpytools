import { test, expect, type Page } from '@playwright/test';
import { openTool, drop, fixture, downloadResult, readDownload, watchErrors, toolError, expectNoA11yViolations, expectNoHorizontalScroll, watchExternal } from './helpers';

const img = (n: string) => fixture(`image/${n}`);

/** Decode image bytes in the page and return its size. */
async function decodeSize(page: Page, buf: Buffer, type = ''): Promise<{ w: number; h: number }> {
  return page.evaluate(async ({ b64, type }) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bmp = await createImageBitmap(new Blob([bytes], type ? { type } : {}));
    return { w: bmp.width, h: bmp.height };
  }, { b64: buf.toString('base64'), type });
}

test.describe('convert-image', () => {
  test('PNG and HEIC to JPG @mobile', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'convert-image');
    await drop(page, [img('photo.png'), img('photo.heic')]);
    await page.getByRole('button', { name: 'Convert', exact: true }).click();
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toMatch(/\.zip$/);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
});
