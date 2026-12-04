import { test, expect, type Page } from '@playwright/test';
import { openTool, drop, fixture, downloadResult, readDownload, watchErrors, watchExternal } from './helpers';

/** Preset pages of the text batch: each opens its base tool with starting settings. */

const T = (name: string) => fixture(`text/${name}`);
const root = (page: Page) => page.locator('[data-tool-root]');
const input = (page: Page) => root(page).locator('textarea').first();
const out = (page: Page, label: string) => root(page).getByLabel(label, { exact: true });
const pressed = (page: Page, group: string) => root(page).locator(`[aria-label="${group}"] button[aria-pressed="true"]`);

function watch(page: Page) {
  const errors = watchErrors(page);
  const external = watchExternal(page);
  return { check: () => { expect(errors).toEqual([]); expect(external).toEqual([]); } };
}

test.describe('case-converter presets', () => {
  const PAGES: [string, string][] = [
    ['camel-case', 'camelCase'], ['pascal-case', 'PascalCase'], ['snake-case', 'snake_case'], ['kebab-case', 'kebab-case'],
    ['constant-case', 'CONSTANT_CASE'], ['lowercase', 'lower case'], ['uppercase', 'UPPER CASE'], ['title-case', 'Title Case'], ['sentence-case', 'Sentence case'],
  ];
  test('each preset starts on its case @mobile', async ({ page }) => {
    const w = watch(page);
    for (const [slug, label] of PAGES) {
      await openTool(page, slug);
      await expect(page.getByText('Set up for this job')).toBeVisible();
      await expect(pressed(page, 'Case')).toHaveText(label);
    }
    w.check();
  });
  test('snake-case converts a list', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'snake-case');
    await input(page).fill('userAccountId\nMax retry count\nbase64Encode');
    await expect(out(page, 'Converted text')).toHaveValue('user_account_id\nmax_retry_count\nbase64_encode');
    w.check();
  });
});

test.describe('word-counter presets', () => {
  const PAGES: [string, string][] = [
    ['character-counter', 'Characters'], ['reading-time', 'Reading time'], ['sentence-counter', 'Sentences'],
    ['paragraph-counter', 'Paragraphs'], ['line-counter', 'Lines'], ['letter-counter', 'Letters'],
  ];
  test('each preset leads with its count', async ({ page }) => {
    const w = watch(page);
    for (const [slug, label] of PAGES) {
      await openTool(page, slug);
      await expect(root(page).locator('.wc__lead span')).toHaveText(label);
    }
    await openTool(page, 'word-counter');
    await expect(root(page).locator('.wc__lead')).toBeHidden();
    w.check();
  });
  test('lead counts are right, Word file included', async ({ page }) => {
    const w = watch(page);
    const lead = root(page).locator('[data-lead-value]');
    await openTool(page, 'letter-counter');
    await input(page).fill('Héllo, wörld 42!');
    await expect(lead).toHaveText('10');
    await openTool(page, 'line-counter');
    await input(page).fill('one\n\ntwo\n');
    await expect(lead).toHaveText('4');
    await openTool(page, 'character-counter');
    await drop(page, T('report.docx'));
    await expect(input(page)).toHaveValue(/Quarterly update/);
    const chars = await root(page).locator('.stat', { has: page.locator('span', { hasText: /^Characters$/ }) }).locator('b').textContent();
    await expect(lead).toHaveText(chars!);
    await openTool(page, 'reading-time');
    await input(page).fill('word '.repeat(476));
    await expect(lead).toHaveText('2 min');
    w.check();
  });
});

test.describe('sort-lines presets', () => {
  test('shuffle-lines starts on Shuffle and shuffles', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'shuffle-lines');
    await expect(pressed(page, 'Order')).toHaveText('Shuffle');
    await expect(root(page).getByRole('button', { name: 'Shuffle again' })).toBeVisible();
    await expect(root(page).getByLabel('Descending (Z to A)')).toBeHidden();
    await input(page).fill('e\nd\nc\nb\na');
    await expect(out(page, 'Sorted lines')).not.toHaveValue('');
    await root(page).getByRole('button', { name: 'Shuffle again' }).click();
    expect((await out(page, 'Sorted lines').inputValue()).split('\n').sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
    w.check();
  });
});

test.describe('curl-to-fetch presets', () => {
  test('curl-to-python shows Python first and converts', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'curl-to-python');
    await expect(root(page).locator('.split label').first()).toHaveText('Python requests');
    await input(page).fill('curl -k -u me:pw -m 5 https://api.example.com/items');
    await expect(out(page, 'Python requests')).toHaveValue(/verify=False/);
    await expect(out(page, 'Python requests')).toHaveValue(/timeout=5/);
    await expect(out(page, 'Python requests')).toHaveValue(/auth=\(/);
    w.check();
  });
});

test.describe('code-formatter presets', () => {
  const PAGES: [string, string][] = [
    ['html-formatter', 'html'], ['css-formatter', 'css'], ['scss-formatter', 'scss'], ['javascript-formatter', 'javascript'],
    ['typescript-formatter', 'typescript'], ['markdown-formatter', 'markdown'], ['yaml-formatter', 'yaml'],
  ];
  test('each preset starts on its language', async ({ page }) => {
    const w = watch(page);
    for (const [slug, lang] of PAGES) {
      await openTool(page, slug);
      await expect(root(page).getByLabel('Language')).toHaveValue(lang);
    }
    w.check();
  });
  test('css-formatter formats CSS', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'css-formatter');
    await input(page).fill('a{color:#FFF}@media (max-width:600px){a{display:none}}');
    await expect(out(page, 'Formatted code')).toHaveValue(/^a \{\n {2}color: #fff;\n\}\n@media \(max-width: 600px\) \{\n {2}a \{\n {4}display: none;/, { timeout: 15_000 });
    w.check();
  });
});

test.describe('code-minifier presets', () => {
  const PAGES: [string, string][] = [['html-minifier', 'HTML'], ['css-minifier', 'CSS'], ['js-minifier', 'JavaScript']];
  test('each preset starts on its language', async ({ page }) => {
    const w = watch(page);
    for (const [slug, label] of PAGES) {
      await openTool(page, slug);
      await expect(pressed(page, 'Language')).toHaveText(label);
    }
    await expect(root(page).getByLabel('Shorten variable names')).toBeVisible();
    w.check();
  });
  test('css-minifier minifies CSS', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'css-minifier');
    await expect(root(page).getByLabel('Shorten variable names')).toBeHidden();
    await input(page).fill('/* note */\na {\n  color: red;\n}\n');
    await expect(out(page, 'Minified code')).toHaveValue(/^a\{color:red;?\}$/);
    w.check();
  });
});

test.describe('json-formatter presets', () => {
  test('json-minifier and json-sort-keys start set and work', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'json-minifier');
    await expect(pressed(page, 'View')).toHaveText('Minified');
    await input(page).fill('{ "b": 1,\n  "a": [1, 2] }');
    await expect(out(page, 'Minified JSON')).toHaveValue('{"b":1,"a":[1,2]}');
    await openTool(page, 'json-sort-keys');
    await expect(root(page).getByLabel('Sort keys A to Z')).toBeChecked();
    await input(page).fill('{"b":1,"a":{"d":2,"c":3}}');
    await expect(out(page, 'Formatted JSON')).toHaveValue('{\n  "a": {\n    "c": 3,\n    "d": 2\n  },\n  "b": 1\n}');
    w.check();
  });
});

test.describe('string-escape presets', () => {
  test('json-escape and json-unescape start set and work', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'json-escape');
    await expect(root(page).getByLabel('Language')).toHaveValue('json');
    await expect(pressed(page, 'Direction')).toHaveText('Escape');
    await input(page).fill('say "hi"\nnow');
    await expect(out(page, 'Result')).toHaveValue('say \\"hi\\"\\nnow');
    await openTool(page, 'json-unescape');
    await expect(pressed(page, 'Direction')).toHaveText('Unescape');
    await input(page).fill('caf\\u00e9\\tok');
    await expect(out(page, 'Result')).toHaveValue('café\tok');
    w.check();
  });
});

test.describe('json-converter presets', () => {
  const PAGES: [string, string, string][] = [['yaml-to-json', 'yaml', 'json'], ['json-to-yaml', 'json', 'yaml'], ['xml-to-json', 'xml', 'json']];
  test('each preset starts with its formats', async ({ page }) => {
    const w = watch(page);
    for (const [slug, from, to] of PAGES) {
      await openTool(page, slug);
      await expect(root(page).getByLabel('From')).toHaveValue(from);
      await expect(root(page).getByLabel('To', { exact: true })).toHaveValue(to);
    }
    w.check();
  });
  test('yaml-to-json converts', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'yaml-to-json');
    await input(page).fill('a: 1\nb: [x, y]\n');
    await expect(out(page, 'Result')).toHaveValue('{\n  "a": 1,\n  "b": [\n    "x",\n    "y"\n  ]\n}');
    w.check();
  });
});

test.describe('spreadsheet-converter presets', () => {
  const PAGES: [string, string][] = [['xlsx-to-csv', 'CSV'], ['csv-to-xlsx', 'Excel (.xlsx)'], ['tsv-to-csv', 'CSV'], ['csv-to-json', 'JSON'], ['json-to-csv', 'CSV']];
  test('each preset starts on its output', async ({ page }) => {
    const w = watch(page);
    for (const [slug, label] of PAGES) {
      await openTool(page, slug);
      expect(await pressed(page, 'Convert to').textContent()).toBe(label);
    }
    w.check();
  });
  test('tsv-to-csv converts a TSV file', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'tsv-to-csv');
    await drop(page, T('people.tsv'));
    await expect(root(page).locator('.tx__status')).toHaveText('1 sheet in people.tsv.');
    await root(page).getByRole('button', { name: 'Convert to CSV' }).click();
    const dl = await downloadResult(page);
    expect(dl.suggestedFilename()).toBe('people.csv');
    expect((await readDownload(dl)).toString('utf8').trim()).toBe('name,age\nAda,36\nLinus,28');
    w.check();
  });
});

test.describe('token-counter presets', () => {
  test('tokenizer-visualizer starts on GPT-4o and shows tokens', async ({ page }) => {
    const w = watch(page);
    await openTool(page, 'tokenizer-visualizer');
    await expect(root(page).getByLabel('Tokenizer')).toHaveValue('Xenova/gpt-4o');
    const gate = root(page).locator('[data-engine]');
    await gate.getByRole('button', { name: /^Download / }).click();
    await expect(gate).toBeHidden({ timeout: 60_000 });
    await root(page).getByLabel('Text', { exact: true }).fill('hello world');
    await expect(root(page).locator('[data-tokens]')).toHaveText('2');
    await expect(root(page).getByRole('region', { name: 'Coloured token view' }).locator('span')).toHaveCount(2);
    w.check();
  });
});
