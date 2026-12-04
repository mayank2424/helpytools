import { test, expect, type Page } from '@playwright/test';
import { openTool, drop, fixture, watchErrors, toolError, expectNoHorizontalScroll, watchExternal } from './helpers';

const F = (name: string) => fixture(`dev/${name}`);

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

test.describe('dev: json-converter', () => {
  test('JSON to YAML, TOML and XML @mobile', async ({ page }) => {
    const w = await start(page, 'json-converter');
    await page.getByLabel('Input', { exact: true }).fill('{"name":"fnrow","port":8080,"tags":["fast","private"],"db":{"host":"localhost","ssl":true}}');
    await page.getByLabel('To', { exact: true }).selectOption('yaml');
    await expect(page.getByRole('textbox', { name: 'Result' })).toHaveValue('name: fnrow\nport: 8080\ntags:\n  - fast\n  - private\ndb:\n  host: localhost\n  ssl: true\n');
    await expect(page.locator('#jc-status')).toHaveText('Detected JSON, converted to YAML.');
    await page.getByLabel('To', { exact: true }).selectOption('toml');
    await expect(page.getByRole('textbox', { name: 'Result' })).toHaveValue('name = "fnrow"\nport = 8080\ntags = [ "fast", "private" ]\n\n[db]\nhost = "localhost"\nssl = true\n');
    await page.getByLabel('To', { exact: true }).selectOption('xml');
    await expect(page.getByRole('textbox', { name: 'Result' })).toHaveValue(/^<\?xml version="1.0" encoding="UTF-8"\?>\n<root>\n  <name>fnrow<\/name>/);
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('YAML example to JSON, then bad YAML', async ({ page }) => {
    const w = await start(page, 'json-converter');
    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(page.getByRole('textbox', { name: 'Result' })).toHaveValue(/"owners": \[\n {4}"asha@example.com",/);
    expect(JSON.parse(await page.getByRole('textbox', { name: 'Result' }).inputValue())).toEqual({ name: 'checkout', port: 8080, debug: false, owners: ['asha@example.com', 'li@example.com'], database: { host: 'db.internal', pool: 10, ssl: true } });
    await page.getByLabel('Input', { exact: true }).fill('a: [1, 2\nb: 3');
    await expect(toolError(page)).toContainText('Invalid YAML at line 2, column 1');
    await drop(page, F('sample.json'));
    await expect(toolError(page)).toBeHidden();
    await expect(page.getByRole('textbox', { name: 'Result' })).toHaveValue(/^name: fnrow\n/);
    clean(w);
  });
});

test.describe('dev: json-to-typescript', () => {
  test('generates interfaces with optional keys @mobile', async ({ page }) => {
    const w = await start(page, 'json-to-typescript');
    await page.getByLabel('JSON sample').fill('{"id":1,"tags":["a"],"orders":[{"sku":"A"},{"sku":"B","gift":true}]}');
    await expect(page.getByLabel('TypeScript')).toHaveValue('export interface Root {\n  id: number;\n  tags: string[];\n  orders: Order[];\n}\n\nexport interface Order {\n  sku: string;\n  gift?: boolean;\n}\n');
    await page.getByRole('button', { name: 'type', exact: true }).click();
    await expect(page.getByLabel('TypeScript')).toHaveValue(/^export type Root = \{/);
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('bad JSON shows where', async ({ page }) => {
    const w = await start(page, 'json-to-typescript');
    await page.getByLabel('JSON sample').fill('{"a":1,}');
    await expect(toolError(page)).toHaveText("Invalid JSON at line 1, column 7: Trailing comma: remove the ',' before '}'.");
    clean(w);
  });
});

test.describe('dev: jwt-decoder', () => {
  test('decodes the example and shows dates', async ({ page }) => {
    const w = await start(page, 'jwt-decoder');
    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(page.getByLabel('Header', { exact: true })).toHaveValue('{\n  "alg": "HS256",\n  "typ": "JWT"\n}');
    await expect(page.getByLabel('Payload', { exact: true })).toHaveValue(/"sub": "user_4821",/);
    await expect(page.getByRole('status').filter({ hasText: 'Not expired' })).toBeVisible();
    await expect(page.locator('table')).toContainText('2025-12-02T00:00:00.000Z');
    await expect(page.locator('table')).toContainText('2100-01-01T00:00:00.000Z');
    await expect(page.getByText('does not check the signature')).toBeVisible();
    clean(w);
  });

  test('expired and malformed tokens', async ({ page }) => {
    const w = await start(page, 'jwt-decoder');
    await page.getByLabel('Token').fill('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIiwiaWF0IjoxNzAwMDAwMDAwLCJleHAiOjE3MDAwMDM2MDB9.zwT7fGpdLvDRQ-i3-OlD3hEizJqDzB2F902P0g2jKNs');
    await expect(page.getByRole('status').filter({ hasText: /^Expired .* ago$/ })).toBeVisible();
    await page.getByLabel('Token').fill('abc.def');
    await expect(toolError(page)).toHaveText('A JWT has three parts separated by dots (header.payload.signature). This has 2.');
    clean(w);
  });
});

test.describe('dev: url-encoder', () => {
  test('encodes, decodes and parses', async ({ page }) => {
    const w = await start(page, 'url-encoder');
    await page.getByLabel('Input', { exact: true }).fill('Café & tea (50%)!');
    await expect(page.getByRole('textbox', { name: 'Result' })).toHaveValue('Caf%C3%A9%20%26%20tea%20%2850%25%29%21');
    await page.getByRole('button', { name: 'Decode' }).click();
    await page.getByLabel('Input', { exact: true }).fill('a%20b%2Fc');
    await expect(page.getByRole('textbox', { name: 'Result' })).toHaveValue('a b/c');
    await page.getByRole('button', { name: 'Parse URL' }).click();
    await page.getByLabel('Input', { exact: true }).fill('https://shop.example.com:8443/cart?id=42&tag=a%20b#top');
    await expect(page.getByRole('row', { name: 'Hostname shop.example.com' })).toBeVisible();
    await expect(page.getByRole('row', { name: 'tag a b' })).toBeVisible();
    clean(w);
  });

  test('broken percent sign', async ({ page }) => {
    const w = await start(page, 'url-encoder');
    await page.getByRole('button', { name: 'Decode' }).click();
    await page.getByLabel('Input', { exact: true }).fill('100%');
    await expect(toolError(page)).toHaveText('Broken percent sign at position 4: "%" must be followed by two hex digits, like %20.');
    clean(w);
  });
});

test.describe('dev: html-entities', () => {
  test('encodes and decodes', async ({ page }) => {
    const w = await start(page, 'html-entities');
    await page.getByLabel('Input', { exact: true }).fill('<b>Tom & "Jerry"</b> café');
    await expect(page.getByRole('textbox', { name: 'Result' })).toHaveValue('&lt;b&gt;Tom &amp; &quot;Jerry&quot;&lt;/b&gt; café');
    await page.getByText('Also encode non-ASCII characters').click();
    await expect(page.getByRole('textbox', { name: 'Result' })).toHaveValue('&lt;b&gt;Tom &amp; &quot;Jerry&quot;&lt;/b&gt; caf&eacute;');
    await page.getByRole('button', { name: 'Decode' }).click();
    await page.getByLabel('Input', { exact: true }).fill('caf&eacute; &#x1F375; &bogus;');
    await expect(page.getByRole('textbox', { name: 'Result' })).toHaveValue('café 🍵 &bogus;');
    await expect(page.getByText('Left as they are')).toContainText('&bogus;');
    clean(w);
  });
});

test.describe('dev: string-escape', () => {
  test('escapes for JSON and regex, rejects bad JSON body', async ({ page }) => {
    const w = await start(page, 'string-escape');
    await page.getByLabel('Input', { exact: true }).fill('say "hi"\n\tnow');
    await expect(page.getByRole('textbox', { name: 'Result' })).toHaveValue('say \\"hi\\"\\n\\tnow');
    await page.getByLabel('Language').selectOption('regex');
    await page.getByLabel('Input', { exact: true }).fill('$5.00 (a+b)');
    await expect(page.getByRole('textbox', { name: 'Result' })).toHaveValue('\\$5\\.00 \\(a\\+b\\)');
    await page.getByLabel('Language').selectOption('json');
    await page.getByRole('button', { name: 'Unescape' }).click();
    await page.getByLabel('Input', { exact: true }).fill('say "hi"');
    await expect(toolError(page)).toHaveText('There is an unescaped double quote. Inside a JSON string it must be written as \\".');
    clean(w);
  });
});

test.describe('dev: number-base-converter', () => {
  test('hex example in every base @mobile', async ({ page }) => {
    const w = await start(page, 'number-base-converter');
    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(page.getByLabel('Decimal (base 10)')).toHaveText('3735928559');
    await expect(page.getByLabel('Binary (base 2)')).toHaveText('11011110101011011011111011101111');
    await expect(page.getByLabel('Octal (base 8)')).toHaveText('33653337357');
    await expect(page.getByLabel('Base 36')).toHaveText('1PS9WXB');
    await page.getByLabel('Written in').selectOption('10');
    await page.getByLabel('Number').fill('123456789012345678901234567890');
    await expect(page.getByLabel('Hexadecimal (base 16)')).toHaveText('18EE90FF6C373E0EE4E3F0AD2');
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('bad digit', async ({ page }) => {
    const w = await start(page, 'number-base-converter');
    await page.getByLabel('Written in').selectOption('8');
    await page.getByLabel('Number').fill('129');
    await expect(toolError(page)).toHaveText('"9" is not a digit in base 8. Base 8 uses 0 to 7.');
    clean(w);
  });
});

test.describe('dev: timestamp-converter', () => {
  test('timestamp to date and back @mobile', async ({ page }) => {
    const w = await start(page, 'timestamp-converter');
    await page.getByLabel('Unix timestamp').fill('1767225600');
    await expect(page.getByLabel('ISO 8601 (UTC)').first()).toHaveText('2026-01-01T00:00:00.000Z');
    await expect(page.getByLabel('UTC', { exact: true })).toHaveText('Thu, 2026-01-01 00:00:00 GMT');
    await expect(page.getByLabel('RFC 2822')).toHaveText('Thu, 01 Jan 2026 00:00:00 GMT');
    await page.getByLabel('Unix timestamp').fill('1767225600123');
    await expect(page.getByText('Read as milliseconds.')).toBeVisible();
    await page.getByLabel('Dates without a zone are in').selectOption('utc');
    await page.getByLabel('Date and time').fill('2026-01-01 05:30');
    await expect(page.getByLabel('Unix seconds').nth(1)).toHaveText('1767245400');
    await expectNoHorizontalScroll(page);
    clean(w);
  });

  test('rejects text', async ({ page }) => {
    const w = await start(page, 'timestamp-converter');
    await page.getByLabel('Unix timestamp').fill('yesterday');
    await expect(toolError(page)).toHaveText('"yesterday" is not a number. A Unix timestamp is a whole number of seconds or milliseconds, like 1767225600.');
    clean(w);
  });
});
