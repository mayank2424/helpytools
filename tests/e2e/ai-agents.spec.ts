import { test, expect, type Page } from '@playwright/test';
import { openTool, drop, fixture, readDownload, watchErrors, toolError, expectNoA11yViolations, expectNoHorizontalScroll, watchExternal } from './helpers';

const fx = (name: string) => fixture(`ai-agents/${name}`);

/** Press the engine gate's download button and wait for the engine to be ready. */
async function getEngine(page: Page, timeout = 60_000) {
  const gate = page.locator('[data-engine]');
  await gate.getByRole('button', { name: /^Download / }).click();
  await expect(gate).toBeHidden({ timeout });
}

async function fill(page: Page, label: string | RegExp, text: string) {
  await page.getByLabel(label, { exact: typeof label === 'string' }).fill(text);
}

async function dl(page: Page, button: ReturnType<Page['getByRole']>) {
  const [d] = await Promise.all([page.waitForEvent('download'), button.click()]);
  return { name: d.suggestedFilename(), text: (await readDownload(d)).toString('utf8'), buf: await readDownload(d) };
}

test.describe('token-counter', () => {
  test('counts tokens with the real GPT-4o tokenizer @mobile', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'token-counter');
    await fill(page, 'Text', 'hello world');
    await expect(page.locator('[data-tokens]')).toHaveText('3');
    await expect(page.locator('[data-words]')).toHaveText('2');
    await expect(page.locator('[data-chars]')).toHaveText('11');
    await page.getByLabel('Tokenizer').selectOption('Xenova/gpt-4o');
    await getEngine(page);
    await expect(page.locator('[data-tokens]')).toHaveText('2');
    await expect(page.getByRole('region', { name: 'Coloured token view' }).locator('span')).toHaveCount(2);
    await fill(page, 'Text', 'Héllo 世界 👋 tokens');
    await expect(page.locator('[data-tokens]')).toHaveText('7');
    await page.getByLabel('Tokenizer').selectOption('Xenova/claude-tokenizer');
    await getEngine(page);
    await expect(page.locator('[data-tokens]')).toHaveText('11');
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
  test('rejects a binary file', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'token-counter');
    await page.locator('[data-tool-root] input[type=file]').first().setInputFiles(fx('corrupt.txt'));
    await expect(toolError(page)).toContainText('does not look like a text file');
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
});

test.describe('context-packer', () => {
  test('packs a folder with .gitignore, lockfile and binary skipped @mobile', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Playwright WebKit does not set webkitRelativePath on folder uploads; the files test below covers WebKit.');
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'context-packer');
    await page.getByLabel('Choose a folder (classic picker)').setInputFiles(fx('project'));
    await expect(page.locator('[data-files]')).toHaveText('5');
    const out = page.getByLabel('Packed text');
    await expect(out).toHaveValue(/### src\/util\/format\.ts/);
    const md = await out.inputValue();
    expect(md).toContain('project/\n');
    expect(md).toContain('.gitignore');
    expect(md).not.toContain('dist/index.js');
    expect(md).not.toContain('package-lock.json');
    expect(md).not.toContain('logo.png');
    expect(md).toContain('````markdown');
    await page.getByRole('button', { name: 'XML tags' }).click();
    await expect(out).toHaveValue(/<file path="src\/index\.ts" tokens="\d+">/);
    const d = await dl(page, page.getByRole('button', { name: 'Download' }));
    expect(d.name).toBe('project-context.xml');
    expect(d.text).toContain('<file_tree>');
    await page.getByLabel('Token budget').fill('10');
    await expect(page.locator('[data-over]')).toContainText('over your budget');
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
  test('says so when every file is binary', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'context-packer');
    await page.locator('label', { hasText: 'Choose files' }).locator('input').setInputFiles([fx('project/logo.png'), fx('corrupt.txt')]);
    await expect(page.getByText('Every file was left out')).toBeVisible();
    await page.locator('label', { hasText: 'Choose files' }).locator('input').setInputFiles([fx('project/README.md'), fx('project/logo.png')]);
    await expect(page.locator('[data-files]')).toHaveText('1');
    await expect(page.getByLabel('Packed text')).toHaveValue(/### README\.md[\s\S]*````markdown\n# Demo/);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
});

test.describe('llm-cost-calculator', () => {
  test('computes monthly cost and honours edited prices @mobile', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'llm-cost-calculator');
    await page.getByLabel('Input tokens per call').fill('1000000');
    await page.getByLabel('Output tokens per call').fill('0');
    await page.getByLabel('Calls per day').fill('1');
    await page.getByLabel('Days per month').fill('30');
    // Claude Sonnet 5.5 input is $2 per 1M tokens: 30 calls a month = $60.
    await expect(page.locator('tr[data-model="claude-sonnet-5.5"] [data-month]')).toHaveText('$60.00');
    await page.getByText('Edit prices (USD per 1M tokens)').click();
    await page.getByLabel('Claude Sonnet 5.5 input price').fill('3');
    await expect(page.locator('tr[data-model="claude-sonnet-5.5"] [data-month]')).toHaveText('$90.00');
    await page.getByLabel('Of the input, cached reads').fill('1000000');
    await expect(page.locator('tr[data-model="claude-sonnet-5.5"] [data-month]')).toHaveText('$3.00');
    await page.getByRole('button', { name: 'Reset to the official prices' }).click();
    await expect(page.getByRole('link', { name: 'Anthropic pricing' })).toHaveAttribute('href', /platform\.claude\.com/);
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
  test('warns when cached tokens exceed input', async ({ page }) => {
    const errors = watchErrors(page);
    await openTool(page, 'llm-cost-calculator');
    await page.getByLabel('Input tokens per call').fill('100');
    await page.getByLabel('Of the input, cached reads').fill('500');
    await expect(toolError(page)).toContainText('cannot be more than the input tokens');
    expect(errors).toEqual([]);
  });
});

test.describe('prompt-builder', () => {
  test('builds a prompt with variables, exports JSON and saves a draft @mobile', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'prompt-builder');
    await page.getByRole('button', { name: 'Clear' }).click();
    await fill(page, 'Role', 'You are a {{tone}} editor.');
    await fill(page, 'Task', 'Fix {{text}}.');
    await page.getByLabel('{{tone}}').fill('calm');
    await expect(page.locator('[data-missing]')).toHaveText('1');
    await page.getByLabel('{{text}}').fill('this line');
    await page.getByRole('button', { name: 'XML tags' }).click();
    await expect(page.getByLabel('Preview')).toHaveValue('You are a calm editor.\n\n<task>\nFix this line.\n</task>\n');
    await expect(page.locator('[data-tokens]')).not.toHaveText('0');
    await page.getByLabel('Download as').selectOption('json');
    const d = await dl(page, page.getByRole('button', { name: 'Download', exact: true }));
    expect(JSON.parse(d.text).variables).toEqual({ tone: 'calm', text: 'this line' });
    await page.getByLabel('Draft name').fill('Editor');
    await page.getByRole('button', { name: 'Save draft' }).click();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Load Editor' })).toBeVisible();
    await expect(page.getByLabel('Preview')).toHaveValue(/Fix this line/);
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
  test('rejects a JSON file that is not an export', async ({ page }) => {
    const errors = watchErrors(page);
    await openTool(page, 'prompt-builder');
    await page.locator('label', { hasText: 'Open a JSON export' }).locator('input').setInputFiles(fx('corrupt.json'));
    await expect(toolError(page)).toContainText('is not a prompt exported from this page');
    expect(errors).toEqual([]);
  });
});

test.describe('prompt-template-filler', () => {
  test('fills a template from CSV and downloads JSONL and ZIP @mobile', async ({ page }) => {
    const errors = watchErrors(page); const external = watchExternal(page);
    await openTool(page, 'prompt-template-filler');
    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(page.locator('[data-count]')).toHaveText('3');
    await page.getByLabel('Id for JSONL').selectOption('name');
    const j = await dl(page, page.getByRole('button', { name: 'Download JSONL' }));
    const lines = j.text.trim().split('\n').map((l) => JSON.parse(l));
    expect(lines[2]).toEqual({ id: 'Carmen, PhD', prompt: expect.stringContaining('the Research team in Bogota') });
    const z = await dl(page, page.getByRole('button', { name: 'Download ZIP' }));
    const { unzipSync } = await import('fflate');
    const files = unzipSync(new Uint8Array(z.buf));
    expect(Object.keys(files).sort()).toEqual(['prompt-001.txt', 'prompt-002.txt', 'prompt-003.txt']);
    expect(new TextDecoder().decode(files['prompt-001.txt'])).toContain('for Asha');
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]); expect(external).toEqual([]);
  });
  test('explains unreadable rows and missing columns', async ({ page }) => {
    const errors = watchErrors(page);
    await openTool(page, 'prompt-template-filler');
    await fill(page, 'Template', 'Hi {{nobody}}');
    await fill(page, 'Rows (CSV, JSON or JSONL)', '[{"a":');
    await expect(toolError(page)).toContainText('The JSON could not be read');
    await fill(page, 'Rows (CSV, JSON or JSONL)', 'a,b\n1,2\n');
    await expect(page.getByRole('list', { name: 'Findings' })).toContainText('No column for {{nobody}}');
    await page.locator('label', { hasText: 'Open file' }).locator('input').setInputFiles(fx('corrupt.csv'));
    await expect(toolError(page)).toContainText('does not look like a text file');
    expect(errors).toEqual([]);
  });
});

test.describe('ai-agents a11y', () => {
  for (const slug of ['token-counter', 'context-packer', 'llm-cost-calculator', 'prompt-builder', 'prompt-template-filler']) {
    test(`${slug} has no serious axe violations`, async ({ page }) => {
      await openTool(page, slug);
      await expectNoA11yViolations(page);
    });
  }
});
