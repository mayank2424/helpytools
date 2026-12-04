import { test, expect, type Page } from '@playwright/test';
import { openTool, drop, fixture, downloadResult, readDownload, watchErrors, expectNoHorizontalScroll, watchExternal } from './helpers';
import { layout } from '../../src/tools/screenshot-framer/logic';

const img = (n: string) => fixture(`image/${n}`);
const fx = (n: string) => fixture(`image-edit/${n}`);

/** Decode image bytes in the page; return the size and the RGBA pixels at the asked points. */
async function decode(page: Page, buf: Buffer, points: [number, number][] = []): Promise<{ w: number; h: number; at: number[][] }> {
  return page.evaluate(async ({ b64, points }) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bmp = await createImageBitmap(new Blob([bytes]));
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
    const g = c.getContext('2d')!; g.drawImage(bmp, 0, 0);
    return { w: bmp.width, h: bmp.height, at: points.map(([x, y]) => Array.from(g.getImageData(x, y, 1, 1).data)) };
  }, { b64: buf.toString('base64'), points });
}
const near = (got: number[], want: number[], tol = 12) => want.every((v, i) => Math.abs(got[i] - v) <= tol);

async function openPreset(page: Page, slug: string) {
  await openTool(page, slug);
  await expect(page.getByText(/It runs on/).first()).toBeVisible();
}

test.describe('convert-image presets', () => {
  const PAGES: [string, string, string][] = [
    ['png-to-jpg', 'PNG', 'jpeg'], ['jpg-to-webp', 'JPG', 'webp'], ['png-to-webp', 'PNG', 'webp'], ['webp-to-jpg', 'WebP', 'jpeg'],
    ['webp-to-png', 'WebP', 'png'], ['avif-to-jpg', 'AVIF', 'jpeg'], ['avif-to-png', 'AVIF', 'png'], ['jpg-to-avif', 'JPG', 'avif'],
    ['png-to-avif', 'PNG', 'avif'], ['bmp-to-png', 'BMP', 'png'], ['gif-to-png', 'GIF', 'png'], ['heic-to-png', 'HEIC', 'png'],
    ['heic-to-webp', 'HEIC', 'webp'], ['tiff-to-jpg', 'TIFF', 'jpeg'], ['svg-to-jpg', 'SVG', 'jpeg'], ['ico-to-png', 'ICO', 'png'],
  ];
  test('every page starts on its output format and names its input', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    for (const [slug, from, to] of PAGES) {
      await openPreset(page, slug);
      await expect(page.getByLabel('Convert to'), slug).toHaveValue(to);
      await expect(page.locator('[data-tool-root]'), slug).toContainText(`Drop ${from} files to convert`);
    }
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });

  test('PNG to JPG converts a real PNG @mobile', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openPreset(page, 'png-to-jpg');
    await drop(page, img('photo.png'));
    await expectNoHorizontalScroll(page);
    await page.getByRole('button', { name: 'Convert', exact: true }).click();
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toMatch(/\.jpg$/);
    const out = await readDownload(dl);
    expect([out[0], out[1], out[2]]).toEqual([0xff, 0xd8, 0xff]);
    const d = await decode(page, out);
    expect([d.w, d.h]).toEqual([640, 480]);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
});

test.describe('image-editor presets', () => {
  const PAGES: [string, string | null, number][] = [['grayscale-image', 'Grayscale', 0], ['sepia-image', 'Sepia', 0], ['invert-image', 'Invert', 0], ['sharpen-image', null, 40]];
  test('every page opens a photo with its filter or sharpen already set', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    for (const [slug, filter, sharp] of PAGES) {
      await openPreset(page, slug);
      await drop(page, fx('quad.png'));
      await expect(page.locator('.ie-canvas'), slug).toBeVisible();
      if (filter) {
        await expect(page.getByRole('tab', { name: 'Filters', exact: true }), slug).toHaveAttribute('aria-selected', 'true');
        await expect(page.getByRole('button', { name: filter, exact: true }), slug).toHaveAttribute('aria-pressed', 'true');
      } else {
        await expect(page.getByRole('tab', { name: 'Adjust', exact: true }), slug).toHaveAttribute('aria-selected', 'true');
        await expect(page.getByRole('slider', { name: /^Sharpen/ }), slug).toHaveValue(String(sharp));
      }
    }
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });

  test('Invert image exports the negative', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openPreset(page, 'invert-image');
    await drop(page, fx('quad.png'));
    await expect(page.locator('.ie-canvas')).toBeVisible();
    await page.getByRole('group', { name: 'Format' }).getByRole('button', { name: 'PNG', exact: true }).click();
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const out = await readDownload(await downloadResult(page));
    // quad.png: red top left, blue top right, green bottom left, white bottom right.
    const d = await decode(page, out, [[10, 10], [390, 10], [10, 290], [390, 290]]);
    expect([d.w, d.h]).toEqual([400, 300]);
    expect(near(d.at[0], [0, 255, 255, 255])).toBe(true);
    expect(near(d.at[1], [255, 255, 0, 255])).toBe(true);
    expect(near(d.at[2], [255, 95, 255, 255])).toBe(true);
    expect(near(d.at[3], [0, 0, 0, 255])).toBe(true);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
});

test.describe('rotate-image presets', () => {
  test('Flip image starts flipped and saves a mirror', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openPreset(page, 'flip-image');
    await expect(page.getByRole('button', { name: 'Flip left to right' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'Flip top to bottom' })).toHaveAttribute('aria-pressed', 'false');
    await drop(page, fx('quad.png'));
    await page.getByRole('button', { name: 'Save rotated' }).click();
    const out = await readDownload(await downloadResult(page));
    const d = await decode(page, out, [[10, 10], [390, 10]]);
    expect([d.w, d.h]).toEqual([400, 300]);
    expect(near(d.at[0], [0, 0, 255, 255])).toBe(true);
    expect(near(d.at[1], [255, 0, 0, 255])).toBe(true);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
});

test.describe('screenshot-framer presets', () => {
  test('every page starts on its frame', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    for (const [slug, label] of [['browser-mockup', 'Browser'], ['macos-window', 'macOS']]) {
      await openPreset(page, slug);
      await expect(page.getByRole('group', { name: 'Window frame' }).getByRole('button', { name: label, exact: true }), slug).toHaveAttribute('aria-pressed', 'true');
    }
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });

  test('Browser mockup exports with the taller browser bar', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openPreset(page, 'browser-mockup');
    await drop(page, fx('screen.png'));
    await expect(page.locator('.sf-stage canvas')).toBeVisible();
    await page.getByRole('button', { name: 'Export PNG' }).click();
    const out = await readDownload(await downloadResult(page));
    const want = layout(600, 360, 'browser', 8, null);
    const d = await decode(page, out);
    expect([d.w, d.h]).toEqual([want.width, want.height]);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
});

test.describe('blur-image presets', () => {
  test('Redact a screenshot starts on pixelate 70 and hides an area', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openPreset(page, 'redact-screenshot');
    await expect(page.getByRole('group', { name: 'Hide with' }).getByRole('button', { name: 'Pixelate' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('slider', { name: /^Strength/ })).toHaveValue('70');
    await drop(page, fx('quad.png'));
    await expect(page.locator('.bl-frame canvas')).toBeVisible();
    await page.getByRole('button', { name: 'Add area' }).click();
    await page.getByRole('button', { name: 'Save images' }).click();
    const out = await readDownload(await downloadResult(page));
    const d = await decode(page, out, [[10, 10], [200, 150]]);
    expect([d.w, d.h]).toEqual([400, 300]);
    expect(near(d.at[0], [255, 0, 0, 255])).toBe(true);
    // The centre, where four colours meet, becomes blocks of averaged colour.
    expect([[255, 0, 0], [0, 0, 255], [0, 160, 0], [255, 255, 255]].some((c) => near(d.at[1], c, 30))).toBe(false);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
});

test.describe('social-image-sizes presets', () => {
  const PAGES: [string, string[]][] = [
    ['instagram-post-size', ['Feed post, square', 'Feed post, portrait 4:5', 'Feed post, landscape 1.91:1']],
    ['instagram-story-size', ['Story or reel, 9:16']], ['x-post-image', ['Post image, 16:9']], ['x-header', ['Header']],
    ['linkedin-post-image', ['Company page post image']], ['linkedin-banner', ['Profile background', 'Company page cover']],
    ['youtube-banner', ['Channel banner']], ['facebook-cover', ['Page cover']],
  ];
  test('every page ticks only its own slots', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    for (const [slug, slots] of PAGES) {
      await openPreset(page, slug);
      await drop(page, fixture('social/photo.jpg'));
      await expect(page.getByRole('button', { name: `Export ${slots.length} image${slots.length > 1 ? 's' : ''}`, exact: true }), slug).toBeEnabled();
      for (const s of slots) await expect(page.getByRole('checkbox', { name: s, exact: true }), `${slug} ${s}`).toBeChecked();
    }
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });

  test('X header exports one 1500 x 500 JPG', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openPreset(page, 'x-header');
    await drop(page, fixture('social/photo.jpg'));
    await page.getByRole('button', { name: 'Export 1 image', exact: true }).click();
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toBe('x-header-1500x500.jpg');
    const d = await decode(page, await readDownload(dl));
    expect([d.w, d.h]).toEqual([1500, 500]);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
});
