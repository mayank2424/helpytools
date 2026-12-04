import { test, expect, type Page } from '@playwright/test';
import { openTool, drop, fixture, watchErrors, toolError, expectNoA11yViolations, expectNoHorizontalScroll, watchExternal } from './helpers';

/** Every Developer tool. Each gets an axe check below. */
const SLUGS = [
  'json-formatter', 'json-converter', 'json-to-typescript', 'jwt-decoder', 'base64', 'url-encoder', 'html-entities', 'string-escape',
  'hash-generator', 'checksum-verifier', 'uuid-generator', 'password-generator', 'regex-tester', 'cron-explainer', 'timestamp-converter',
  'sql-formatter', 'code-formatter', 'code-minifier', 'color-converter', 'contrast-checker', 'gradient-generator', 'shadow-generator',
  'qr-code-generator', 'qr-code-reader', 'number-base-converter', 'chmod-calculator', 'cidr-calculator', 'user-agent-parser',
  'curl-to-fetch', 'env-diff', 'semver-checker', 'meta-tag-preview',
];

const F = (name: string) => fixture(`dev/${name}`);

/** Open a tool while recording console errors and third-party requests. */
async function start(page: Page, slug: string) {
  const errors = watchErrors(page);
  const external = watchExternal(page);
  await openTool(page, slug);
  return { errors, external };
}

function clean({ errors, external }: { errors: string[]; external: string[] }) {
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
}

test.describe('dev: json-formatter', () => {
  test('formats, minifies and keeps big numbers @mobile', async ({ page }) => {
    const w = await start(page, 'json-formatter');
    await page.getByLabel('JSON input').fill('{"id":12345678901234567890,"a":[1,{"b":null}]}');
    await expect(page.getByLabel('Formatted JSON')).toHaveValue('{\n  "id": 12345678901234567890,\n  "a": [\n    1,\n    {\n      "b": null\n    }\n  ]\n}');
    await expect(page.locator('#jf-status')).toContainText('Valid JSON');
    await page.getByRole('button', { name: 'Minified' }).click();
    await expect(page.getByLabel('Minified JSON')).toHaveValue('{"id":12345678901234567890,"a":[1,{"b":null}]}');
    await page.getByRole('button', { name: 'Tree' }).click();
    await expect(page.getByRole('region', { name: 'JSON tree' })).toContainText('12345678901234567890');
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('opens a file and downloads the result', async ({ page }) => {
    const w = await start(page, 'json-formatter');
    await drop(page, F('sample.json'));
    await expect(page.getByLabel('Formatted JSON')).toHaveValue(/"big": 12345678901234567890/);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download' }).click()]);
    expect(dl.suggestedFilename()).toBe('sample.json');
    clean(w);
  });

  test('shows line and column for broken JSON and rejects binary', async ({ page }) => {
    const w = await start(page, 'json-formatter');
    await drop(page, F('broken.json'));
    await expect(toolError(page)).toHaveText("Invalid JSON at line 3, column 20: Trailing comma: remove the ',' before ']'.");
    await drop(page, F('corrupt.json'));
    await expect(toolError(page)).toContainText('does not look like a text file');
    clean(w);
  });
});

test.describe('dev: base64', () => {
  test('encodes and decodes text, URL-safe @mobile', async ({ page }) => {
    const w = await start(page, 'base64');
    await page.getByLabel('Text to encode').fill('héllo wörld ✓');
    await expect(page.getByLabel('Base64', { exact: true })).toHaveValue('aMOpbGxvIHfDtnJsZCDinJM=');
    await page.getByRole('checkbox', { name: /URL-safe/ }).check();
    await expect(page.getByLabel('Base64', { exact: true })).toHaveValue('aMOpbGxvIHfDtnJsZCDinJM');
    await page.getByRole('button', { name: 'Decode' }).click();
    await page.getByLabel('Base64 to decode').fill('aMOpbGxvIHfDtnJsZCDinJM');
    await expect(page.getByLabel('Decoded text')).toHaveValue('héllo wörld ✓');
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('bad Base64 explains the problem', async ({ page }) => {
    const w = await start(page, 'base64');
    await page.getByRole('button', { name: 'Decode' }).click();
    await page.getByLabel('Base64 to decode').fill('Zm9v!');
    await expect(toolError(page)).toContainText("The character '!' at position 5 is not valid Base64.");
    clean(w);
  });

  test('pasted image Base64 decodes to a PNG', async ({ page }) => {
    const w = await start(page, 'base64');
    await page.getByRole('button', { name: 'Decode' }).click();
    const b64 = (await import('node:fs')).readFileSync(F('png.b64.txt'), 'utf8');
    await page.getByLabel('Base64 to decode').fill(`data:image/png;base64,${b64}`);
    await expect(page.getByAltText('Decoded PNG image')).toBeVisible();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download decoded.png' }).click()]);
    const buf = (await import('node:fs')).readFileSync((await dl.path())!);
    expect(buf.subarray(1, 4).toString()).toBe('PNG');
    expect(buf.length).toBe(70);
    clean(w);
  });

  test('encodes a file and decodes a Base64 file back', async ({ page }) => {
    const w = await start(page, 'base64');
    await page.getByRole('button', { name: 'File' }).click();
    await drop(page, F('hello.txt'));
    await expect(page.getByLabel('Base64 of your file')).toHaveValue('aGVsbG8gZm5yb3cK');
    await page.getByRole('button', { name: 'Decode' }).click();
    await drop(page, F('png.b64.txt'));
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('[data-tool-result]').getByRole('button', { name: /^Download$/ }).click()]);
    expect(dl.suggestedFilename()).toBe('png.png');
    const buf = (await import('node:fs')).readFileSync((await dl.path())!);
    expect(buf.length).toBe(70);
    await drop(page, F('not-base64.txt'));
    await expect(toolError(page)).toContainText('not-base64.txt does not contain valid Base64.');
    clean(w);
  });
});

test.describe('dev: axe', () => {
  for (const slug of SLUGS) {
    test(`${slug} passes axe`, async ({ page }) => {
      test.skip(!(await page.request.get(`/${slug}`)).ok(), `${slug} not built yet`);
      const w = await start(page, slug);
      const ex = page.getByRole('button', { name: 'Try an example' }).first();
      if (await ex.count()) await ex.click();
      await expectNoA11yViolations(page);
      clean(w);
    });
  }
});
